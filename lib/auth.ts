import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { database, demoMode } from './db.ts';
import { digest, verifyPassword } from './password.ts';
export { allowed } from './access.ts';

export function totpCounter(secret: string, code: string, now = Date.now()) {
  if (!/^\d{6}$/.test(code) || !/^[A-Fa-f0-9]{40,}$/.test(secret)) return null;
  const current = Math.floor(now / 30000);
  for (const counter of [current - 1, current, current + 1]) {
    const data = Buffer.alloc(8);
    data.writeBigUInt64BE(BigInt(counter));
    const hash = createHmac('sha1', Buffer.from(secret, 'hex')).update(data).digest();
    const otp = String((hash.readUInt32BE(hash[hash.length - 1] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
    if (timingSafeEqual(Buffer.from(otp), Buffer.from(code))) return BigInt(counter);
  }
  return null;
}

export async function currentUser() {
  const raw = (await cookies()).get('forecourt_session')?.value;
  if (!raw) return null;
  const session = await database().session.findUnique({ where: { hash: digest(raw) }, include: { user: { include: { outlet: true } } } });
  return session && session.expires > new Date() && session.user.outlet.demo === demoMode() ? session.user : null;
}
export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}

export async function login(email: string, password: string, code: string, remember=true) {
  const db = database();
  const key = digest(email.toLowerCase());
  const [attempt] = await db.$queryRaw<{attempts:number}[]>`
    INSERT INTO "LoginThrottle" ("key","attempts","window") VALUES (${key},1,now())
    ON CONFLICT ("key") DO UPDATE SET
    "attempts" = CASE WHEN "LoginThrottle"."window" < now() - interval '15 minutes' THEN 1 ELSE LEAST("LoginThrottle"."attempts" + 1, 9) END,
    "window" = CASE WHEN "LoginThrottle"."window" < now() - interval '15 minutes' THEN now() ELSE "LoginThrottle"."window" END
    RETURNING "attempts"`;
  if (attempt.attempts > 8) return null;
  const user = await db.user.findUnique({ where: { email }, include: { outlet: true } });
  const plausible = verifyPassword(password, user?.password ?? '0000000000000000:' + '0'.repeat(128));
  if (!plausible || !user || user.outlet.demo !== demoMode()) {
    if(user&&user.outlet.demo===demoMode())await db.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Authentication',action:'LOGIN_FAILED',recordId:user.id}});
    return null;
  }
  const privileged = user.roles.some(role => ['owner','manager','accountant','payroll','auditor'].includes(role));
  const counter = user.totp ? totpCounter(user.totp, code) : null;
  if ((user.totp || (!user.outlet.demo && privileged)) && counter === null) {
    await db.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Authentication',action:'LOGIN_FAILED',recordId:user.id}});return null;
  }
  const raw = randomBytes(32).toString('hex');
  const expires = new Date(Date.now() + 8 * 3600_000);
  const accepted = await db.$transaction(async tx => {
    if (counter !== null) {
      const used = await tx.user.updateMany({
        where: { id: user.id, OR: [{ lastTotp: null }, { lastTotp: { lt: counter } }] },
        data: { lastTotp: counter },
      });
      if (!used.count) return false;
    }
    await tx.session.create({ data: { hash: digest(raw), userId: user.id, expires } });
    await tx.adminAudit.create({data:{outletId:user.outletId,actor:user.name,module:'Authentication',action:'LOGIN',recordId:user.id}});
    await tx.loginThrottle.deleteMany({ where: { key } });
    return true;
  });
  if (!accepted) return null;
  (await cookies()).set('forecourt_session', raw, { httpOnly: true, secure: !demoMode(), sameSite: 'lax', path: '/', ...(remember?{expires}:{}) });
  return user;
}

export async function logout() {
  const jar = await cookies();
  const raw = jar.get('forecourt_session')?.value;
  if (raw) await database().session.deleteMany({ where: { hash: digest(raw) } });
  jar.delete('forecourt_session');
}

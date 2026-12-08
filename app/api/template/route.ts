import { allowed, currentUser } from '@/lib/auth';
export async function GET(){
  const user=await currentUser();
  if(!user||!allowed(user.roles,'prices'))return new Response('Forbidden',{status:403});
  return new Response('dealer_code,grade,rsp_inr_per_litre,effective_ist,provider,reference,evidence\r\n',{headers:{'Content-Type':'text/csv','Content-Disposition':'attachment; filename="dealer-price-advice.csv"','Cache-Control':'no-store'}});
}

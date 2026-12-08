import type { MetadataRoute } from 'next';
export const dynamic='force-dynamic';
export default function robots():MetadataRoute.Robots{
  const base=process.env.PUBLIC_SITE_URL;
  return process.env.APP_MODE!=='live'||!base?{rules:{userAgent:'*',disallow:'/'}}:{rules:{userAgent:'*',allow:'/',disallow:['/admin','/staff','/login','/record','/api']},sitemap:new URL('/sitemap.xml',base).toString()};
}

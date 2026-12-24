import Link from 'next/link';
import {ArrowUpRight,Mail,MessageCircle} from 'lucide-react';
import {adminSupabase} from '@/lib/supabase';

const link=(v?:string)=>{
  const s=(v||'').replace(/\s/g,'');
  return !s?'':/^https?:\/\//i.test(s)?s:`https://${s}`;
};

export default async function Footer(){
  let settings:any={};
  try{
    const {data}=await adminSupabase().from('settings').select('*');
    settings=Object.fromEntries((data||[]).map((x:any)=>[x.key,x.value]));
  }catch{}
  const wa=settings.whatsapp||process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  const email=settings.business_email||'ogstudios@gmail.com';
  const instagram=link(settings.instagram), linkedin=link(settings.linkedin);
  const waHref=wa?(wa.startsWith('http')?wa:`https://wa.me/${wa.replace(/\D/g,'')}`):'#';

  return <footer className="footer"><div className="container footer-grid">
    <div>
      <div className="eyebrow">OG STUDIOS.TECH</div>
      <h3 style={{fontSize:30,letterSpacing:'-.04em'}}>Build. Learn. Create.</h3>
      <p className="muted">Digital products, software solutions and practical technology experiences built for the real world.</p>
    </div>
    <div>
      <h4>Explore</h4>
      <Link href="/#services">Services</Link>
      <Link href="/work">Work</Link>
      <Link href="/classes">Classes</Link>
      <Link href="/#about">About</Link>
    </div>
    <div>
      <h4>Start</h4>
      <Link href="/start-project">Discuss a project <ArrowUpRight size={13} style={{verticalAlign:'middle'}}/></Link>
      <Link href="/contact">Contact</Link>
      {wa?<a href={waHref} target="_blank" rel="noreferrer"><MessageCircle size={13} style={{verticalAlign:'middle'}}/> WhatsApp</a>:null}
    </div>
    <div>
      <h4>Connect</h4>
      <a href={`mailto:${email}`}><Mail size={13} style={{verticalAlign:'middle'}}/> {email}</a>
      {instagram&&<a href={instagram} target="_blank" rel="noreferrer">Instagram</a>}
      {linkedin&&<a href={linkedin} target="_blank" rel="noreferrer">LinkedIn</a>}
      <div style={{display:'flex',gap:12,marginTop:18,fontSize:12}}>
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
      </div>
      <span className="muted" style={{fontSize:12,display:'block',marginTop:10}}>© {new Date().getFullYear()} OG Studios.Tech</span>
    </div>
  </div></footer>;
}
import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Staff} from './staff.jsx';
import './style.css';

export async function api(path, method='GET', data) {
  const response = await fetch('/api'+path,{method,...(method === 'GET' ? {} : {
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data ?? {})
  })});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export function useLoad(path) {
  const [data,setData] = useState(undefined);
  const [error,setError] = useState('');
  useEffect(() => {
    let active = true;
    setData(undefined);
    setError('');
    api(path).then(result => {if (active) setData(result);},failure => {if (active) setError(failure.message);});
    return () => {active = false;};
  },[path]);
  return {data,error,setData};
}
export const money = (amount,currency) => new Intl.NumberFormat('en',{style:'currency',currency,maximumFractionDigits:2}).format(amount);
export const date = value => new Date(value).toLocaleString();
export const Notice = ({children}) => children ? <p className="notice" role="status">{children}</p> : null;
export function Task({children}) {
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  async function run(action) {
    setNotice('');
    setBusy(true);
    try { setNotice(await action() ?? ''); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
  }
  return <>{children(run,busy)}<Notice>{notice}</Notice></>;
}
export const Intro = ({title,children}) => <header className="intro"><h1>{title}</h1>{children && <p>{children}</p>}</header>;

function Home() {
  return <>
    <section className="hero">
      <div className="heroType">
        <p className="eyebrow">BON W BONDOG · COFFEE & NUTS</p>
        <h1>Your coffee,<br/>your <em>personality.</em></h1>
        <p>Answer a few simple questions and discover the coffee that matches your taste.</p>
        <div className="actions"><a className="button" href="/quiz">Find Your Perfect Coffee <span aria-hidden="true">↗</span></a><a className="button outline" href="/menu">Explore Our Menu</a></div>
      </div>
      <div className="heroPhoto" role="img" aria-label="Fresh coffee with latte art"/>
    </section>
    <div className="wrap homepage">
      <section className="discovery">
        <div><p className="eyebrow">THE DIGITAL MENU</p><h2>Find your next favorite.</h2><p>Browse coffee and nuts, then order at the counter.</p><a href="/menu">Browse coffee & nuts <span aria-hidden="true">→</span></a></div>
        <div><p className="eyebrow">THE LOYALTY CLUB</p><h2>Every visit adds up.</h2><p>Scan your purchase QR at the counter to earn points toward your next reward.</p><a href="/loyalty">Explore loyalty <span aria-hidden="true">→</span></a></div>
      </section>
    </div>
  </>;
}

function Card({product:p,currency,children}) {
  return <article className="card">
    {p.image && <img loading="lazy" src={p.image} alt={p.name}/>}
    <div className="cardBody"><div className="spread"><h2>{p.name}</h2><strong>{money(p.price,currency)}</strong></div>
    <p>{p.description}</p><small>{[p.sizes,p.notes].filter(Boolean).join(' · ')}</small>
    {children}</div>
  </article>;
}
function Menu({catalog}) {
  const category = new URLSearchParams(location.search).get('category') === 'nuts' ? 'Nuts' : 'Coffee';
  const [filter,setFilter] = useState('All');
  const items = catalog.products.filter(p => p.category === category && (category === 'Nuts' || filter === 'All' || p.attributes.temperature?.includes(filter)));
  return <section className="wrap">
    <Intro title="The Menu">Browse our sample menu. Place your order at the counter.</Intro>
    <div className="spread menuTools">
      <nav aria-label="Menu category" className="tabs">
        {['Coffee','Nuts'].map(name => <a key={name} className={category === name ? 'selected' : ''} aria-current={category === name ? 'page' : undefined} href={name === 'Coffee' ? '/menu' : '/menu?category=nuts'}>{name}</a>)}
      </nav>
      {category === 'Coffee' && <label className="inline">Temperature <select value={filter} onChange={e=>setFilter(e.target.value)}><option>All</option>{catalog.questions.find(q=>q.key === 'temperature').options.filter(option=>option !== catalog.questions.find(q=>q.key === 'temperature').neutral).map(option=><option key={option}>{option}</option>)}</select></label>}
    </div>
    <div className="cards">{items.map(p => <Card key={p.id} product={p} currency={catalog.rules.currency}/>)}</div>
    {!items.length && <p>No products to display.</p>}
  </section>;
}

function Quiz({catalog}) {
  const [step,setStep] = useState(0);
  const [answers,setAnswers] = useState({});
  const [results,setResults] = useState(null);
  const q = catalog.questions[step];
  if (results) {
    const [best,...alternatives] = results;
    return <section className="wrap">
      <Intro title={best ? 'Your perfect match' : 'Consultation complete'}>Thanks for sharing your coffee preferences.</Intro>
      {best ? <>
        <div className="featured"><Card product={best.product} currency={catalog.rules.currency}>
          <h3>Why we picked it</h3>
          <p>{best.reasons.length ? 'This coffee matches these choices from your consultation.' : 'This was the closest available option based on your answers.'}</p>
          {!!best.reasons.length && <ul>{best.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul>}
          <small>{Object.values(best.product.attributes).flat().join(' · ')}</small>
        </Card></div>
        {!!alternatives.length && <><h2>Also worth a sip</h2><div className="cards">{alternatives.map(({product}) => <Card key={product.id} product={product} currency={catalog.rules.currency}/>)}</div></>}
      </> : <p>Check the menu for available products.</p>}
      <div className="actions"><a href="/menu" className="button">Explore the Full Menu</a><button className="outline" onClick={() => setResults(null)}>Change my answers</button></div>
    </section>;
  }
  return <section className="wrap narrow">
    <Intro title="Coffee Consultant">Find a coffee that fits your taste.</Intro>
    <div className="panel">
      <p className="eyebrow">Question {step+1} of {catalog.questions.length}</p>
      <progress aria-label="Questionnaire progress" value={step+1} max={catalog.questions.length}/>
      <h2>{q.label}</h2>
      <div className="choices">{q.options.map(option => <button key={option} className={answers[q.key] === option ? 'selected' : 'outline'} aria-pressed={answers[q.key] === option} onClick={() => setAnswers({...answers,[q.key]:option})}>{option}</button>)}</div>
      <Task>{(run,busy) => <div className="spread">
        <button className="outline" disabled={!step || busy} onClick={() => setStep(step-1)}>Back</button>
        <button disabled={!answers[q.key] || busy} onClick={() => step+1 < catalog.questions.length ? setStep(step+1) : run(async () => setResults(await api('/recommend','POST',{answers})))}>{step+1 === catalog.questions.length ? 'See My Match' : 'Next'}</button>
      </div>}</Task>
    </div>
  </section>;
}

function Auth({staff=false,onUser}) {
  const [register,setRegister] = useState(false);
  return <section className="wrap narrow">
    <Intro title={staff ? 'Staff Sign In' : register ? 'Join the Loyalty Club' : 'Loyalty Sign In'}/>
    <div className="panel">
      <Task>{(run,busy) => <form onSubmit={e => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => onUser(await api(register ? '/register' : '/login','POST',{...fields,staff})));
      }}>
        {register && <label>Name<input name="name" autoComplete="name" maxLength={80} required/></label>}
        <label>Phone number<input name="phone" type="tel" autoComplete="tel" required/></label>
        <label>Password<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} maxLength={128} required/></label>
        <button disabled={busy}>{register ? 'Create Account' : 'Sign In'}</button>
      </form>}</Task>
      {!staff && <p><button className="textButton" onClick={() => setRegister(!register)}>{register ? 'Already a member? Sign in' : 'New here? Create an account'}</button></p>}
    </div>
  </section>;
}

export function Reward({reward,rules}) {
  return <article className="reward">
    <h2>{reward?.discount ?? rules.discount}% off your next purchase</h2>
    <p>{reward ? 'Unlocked · Show this code to staff at the counter.' : 'Locked · Earn '+rules.threshold+' points to unlock.'}</p>
    {reward && <code>{reward.id}</code>}
  </article>;
}

function Loyalty({rewardsOnly}) {
  const {data,error} = useLoad('/loyalty');
  if (!data) return <section className="wrap"><Notice>{error || 'Loading your account…'}</Notice></section>;
  const {account,rules,reward,transactions,redeemed} = data;
  return <section className="wrap">
    <Intro title={rewardsOnly ? 'Your Rewards' : 'Your Loyalty Account'}>Welcome, {account.name}.</Intro>
    <nav className="tabs" aria-label="Loyalty pages"><a className={!rewardsOnly ? 'selected' : ''} href="/loyalty">Points</a><a className={rewardsOnly ? 'selected' : ''} href="/rewards">Rewards</a></nav>
    {!rewardsOnly && <div className="panel points">
      <strong className="balance">{account.points} <small>points</small></strong>
      <progress aria-label="Progress toward reward" value={Math.min(account.points,reward?.threshold ?? rules.threshold)} max={reward?.threshold ?? rules.threshold}/>
      <p>{reward ? 'Congratulations! You unlocked a '+reward.discount+'% discount.' : 'You’re '+(rules.threshold-account.points)+' points away from your next discount.'}</p>
      <small>Earn 1 point per {money(rules.spend,rules.currency)} spent in shop.</small>
    </div>}
    <Reward reward={reward} rules={rules}/>
    {!rewardsOnly && <section className="panel"><h2>Points activity</h2><History rows={transactions} render={t => <><span>{t.purchase ? 'Purchase #'+t.purchase : 'Reward redemption'}</span><strong>{t.points > 0 ? '+' : ''}{t.points} pts</strong><small>{date(t.created)}</small></>}/></section>}
    <section className="panel"><h2>Redeemed rewards</h2><History rows={redeemed} render={r => <><strong>{r.discount}% discount</strong><small>{date(r.redeemed)}</small></>}/></section>
  </section>;
}
export function History({rows,render}) {
  return rows.length ? <ul className="history">{rows.map((row,index) => <li key={row.id ?? index}>{render(row)}</li>)}</ul> : <p>No activity yet.</p>;
}

function Claim() {
  const [key,setKey] = useState(new URLSearchParams(location.search).get('token'));
  const [earned,setEarned] = useState(null);
  return <section className="wrap narrow">
    <Intro title="Collect Your Points">Use the unique QR from your in-store purchase.</Intro>
    <div className="panel">
      {earned != null ? <><h2>Congratulations! You earned {earned} loyalty {earned === 1 ? 'point' : 'points'}.</h2><a className="button" href="/loyalty">View Your Points</a></> :
        key ? <Task>{(run,busy) => <button disabled={busy} onClick={() => run(async () => {
          const result = await api('/claim','POST',{token:key});
          history.replaceState(null,'','/claim');
          setKey(null);
          setEarned(result.earned);
        })}>Verify Purchase & Earn Points</button>}</Task> : <p>Scan the QR code issued by staff to begin.</p>}
    </div>
  </section>;
}

function CatalogPage({path,user}) {
  const {data,error,setData} = useLoad('/catalog');
  if (!data) return <section className="wrap"><Notice>{error || 'Loading…'}</Notice></section>;
  if (path === '/menu') return <Menu catalog={data}/>;
  if (path === '/quiz') return <Quiz catalog={data}/>;
  return <Staff catalog={data} refresh={async () => setData(await api('/catalog'))} user={user}/>;
}

function App() {
  const path = location.pathname.replace(/\/+$/,'') || '/';
  const {data:user,error,setData:setUser} = useLoad('/session');
  const admin = path === '/staff';
  const loyalty = ['/loyalty','/rewards','/claim'].includes(path);
  let page;
  if (path === '/') page = <Home/>;
  else if (['/menu','/quiz'].includes(path)) page = <CatalogPage path={path}/>;
  else if (loyalty || admin) {
    if (user === undefined && !error) page = <div className="wrap"><Notice>Loading…</Notice></div>;
    else if (error) page = <div className="wrap"><Notice>{error}</Notice></div>;
    else if (user?.role !== (admin ? 'staff' : 'customer')) page = <Auth staff={admin} onUser={setUser}/>;
    else if (admin) page = <CatalogPage path={path} user={user}/>;
    else if (path === '/claim') page = <Claim/>;
    else page = <Loyalty rewardsOnly={path === '/rewards'}/>;
  } else page = <section className="wrap"><Intro title="Page unavailable"/><a href="/">Back to home</a></section>;

  return <>
    <header className="top"><div className="shell">
      <a className="brand" href="/" aria-label="Bon W Bondog home"><span className="brandIcon" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 8h13v5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Zm13 1h2a2.5 2.5 0 1 1 0 5h-2M2 21h16M7 5V2m5 3V2"/></svg></span><span>BON <i>W</i> BONDOG</span></a>
      <nav aria-label="Main"><a aria-current={path === '/quiz' ? 'page' : undefined} href="/quiz">Consultant</a><a aria-current={path === '/menu' ? 'page' : undefined} href="/menu">Menu</a><a aria-current={loyalty ? 'page' : undefined} href="/loyalty">Loyalty</a></nav>
      {user && <Task>{(run,busy)=><button className="signOut" disabled={busy} onClick={() => run(async () => {await api('/logout','POST'); setUser(null);})}>Sign out</button>}</Task>}
    </div></header>
    <main>{page}</main>
    <footer><div className="shell"><span>BON W BONDOG</span><a href="/staff">Staff Console</a></div></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);

import React,{useEffect,useState} from 'react';
import './loyalty-page.css';

const copy = {
  ar:{brand:'بن وبندق',advisor:'مستشار القهوة',home:'الرئيسية',member:'حساب الولاء',eyebrow:'برنامج الولاء',title:'كل طلب يقرّبك للمكافأة.',intro:'اجمع نقاطك مع كل زيارة، واستخدم أكواد الزوار لإضافة النقاط إلى محفظتك.',points:'نقطة',goal:'المكافأة عند',enter:'أدخل كود الولاء',placeholder:'أدخل الكود',add:'أضف 10 نقاط',checking:'جارٍ التحقق…',guest:'محفظة زائر',guestHint:'نقاطك محفوظة على الخادم. أنشئ حساباً أو سجّل الدخول لنقلها إلى رصيدك الشخصي.',account:'رصيد حسابك',accountHint:'رصيدك مرتبط بحسابك ويشمل مشتريات QR والأكواد المؤهلة.',reward:'مكافأتك',rewardReady:'المكافأة متاحة',rewardProgress:'اجمع {n} نقطة إضافية للوصول إلى المكافأة.',guestReward:'سجّل الدخول أو أنشئ حساباً لنقل النقاط وفتح مكافآتك.',transactions:'آخر حركات النقاط',promo:'كود زائر',purchase:'شراء موثق',noActivity:'لا توجد حركات بعد.',offers:'العروض والإشعارات',offersGuest:'سجّل الدخول وفعّل موافقتك على العروض لعرض الحملات المتاحة لحسابك.',offersConsent:'العروض غير مفعّلة لهذا الحساب حالياً.',noOffers:'لا توجد عروض حالية لحسابك.',enable:'إعداد العروض والإشعارات',coupons:'المكافآت',couponHint:'هذا رمز مكافأة حقيقي من حسابك. اعرضه للموظف عند الاستبدال.',noCoupons:'ستظهر مكافأتك هنا عند استحقاقها.',login:'احفظ نقاطك في حسابك',register:'إنشاء حساب',signin:'تسجيل الدخول',name:'الاسم',phone:'رقم الهاتف',password:'كلمة المرور',create:'إنشاء الحساب ونقل النقاط',logIn:'تسجيل الدخول ونقل النقاط',switchLogin:'لديك حساب؟ سجّل الدخول',switchRegister:'جديد معنا؟ أنشئ حساباً',logged:'تم تسجيل الدخول ونقل أي نقاط زائر مستحقة.',language:'English',notices:'إشعارات العروض',showNotices:'عرض العروض الحالية',later:'أكمل كزائر',pointsLine:'رصيدك الحالي',visitAdvisor:'اكتشف قهوتك المناسبة',codeSuccess:'أُضيفت 10 نقاط إلى رصيدك.',invalid:'الكود غير صالح أو سبق استخدامه.',load:'جارٍ تحميل برنامج الولاء…',visitorName:'زائر',recent:'حركة النقاط'},
  en:{brand:'Bon & Bondoq',advisor:'Coffee advisor',home:'Home',member:'Loyalty account',eyebrow:'Loyalty program',title:'Every order brings you closer to a reward.',intro:'Collect points with each visit, or use a visitor code to add points to your wallet.',points:'points',goal:'Reward at',enter:'Enter a loyalty code',placeholder:'Enter your code',add:'Add 10 points',checking:'Checking…',guest:'Visitor wallet',guestHint:'Your points are saved on the server. Create an account or sign in to move them to your member balance.',account:'Your account balance',accountHint:'Your balance includes verified purchase QRs and eligible codes.',reward:'Your reward',rewardReady:'Reward available',rewardProgress:'Collect {n} more points to reach your reward.',guestReward:'Sign in or create an account to move your points and unlock member rewards.',transactions:'Recent point activity',promo:'Visitor code',purchase:'Verified purchase',noActivity:'No activity yet.',offers:'Offers and notifications',offersGuest:'Sign in and enable offer consent to see campaigns available to your account.',offersConsent:'Offers are not enabled for this account.',noOffers:'There are no current offers for your account.',enable:'Manage offers and notifications',coupons:'Rewards',couponHint:'This is an active reward code on your account. Show it to staff when redeeming.',noCoupons:'Your reward will appear here when you qualify.',login:'Save your points to an account',register:'Create account',signin:'Sign in',name:'Name',phone:'Phone number',password:'Password',create:'Create account and move points',logIn:'Sign in and move points',switchLogin:'Already a member? Sign in',switchRegister:'New here? Create an account',logged:'Signed in. Any eligible visitor points were moved to your account.',language:'العربية',notices:'Offer notifications',showNotices:'View current offers',later:'Continue as visitor',pointsLine:'Current balance',visitAdvisor:'Find your coffee match',codeSuccess:'10 points were added to your balance.',invalid:'This code is invalid or has already been used.',load:'Loading loyalty…',visitorName:'Visitor',recent:'Point activity'}
};

copy.ar.placeholder='أدخل الكود';
copy.en.placeholder='Enter your code';
copy.ar.invalid='الكود غير صالح أو سبق استخدامه.';
copy.en.invalid='This code is invalid or has already been used.';

async function api(path,method='GET',data){
  const response=await fetch('/api'+path,{method,...(method==='GET'?{}:{headers:{'Content-Type':'application/json'},body:JSON.stringify(data??{})})});
  const result=await response.json();
  if(!response.ok) throw new Error(result.error||'Request failed.');
  return result;
}

export default function LoyaltyPage({user,onUser,onLanguage}){
  const [language,setLanguage]=useState('ar');
  const [data,setData]=useState(null);
  const [loadError,setLoadError]=useState('');
  const [code,setCode]=useState('');
  const [status,setStatus]=useState(null);
  const [loading,setLoading]=useState(false);
  const [showAuth,setShowAuth]=useState(false);
  const [register,setRegister]=useState(false);
  const [notificationOpen,setNotificationOpen]=useState(false);
  const [offers,setOffers]=useState([]);
  const [offersError,setOffersError]=useState('');
  const t=copy[language];
  const isCustomer=user?.role==='customer';

  async function refresh(){
    setLoadError('');
    try{setData(await api('/loyalty-page'));}catch(error){setLoadError(error.message);}
  }
  useEffect(()=>{refresh();},[user?.id]);
  useEffect(()=>{
    const oldLang=document.documentElement.lang,oldDir=document.documentElement.dir;
    document.documentElement.lang=language;
    document.documentElement.dir=language==='ar'?'rtl':'ltr';
    return()=>{document.documentElement.lang=oldLang;document.documentElement.dir=oldDir;};
  },[language]);
  useEffect(()=>{
    let active=true;
    if(!isCustomer||!data?.marketing){setOffers([]);setOffersError('');return()=>{active=false;};}
    api('/membership/offers','POST').then(value=>{if(active)setOffers(value.offers||[]);},error=>{if(active)setOffersError(error.message);});
    return()=>{active=false;};
  },[isCustomer,data?.marketing,data?.account?.id]);

  if(!data)return <section className="loyaltyPage"><p className="lp-loading" role="status">{loadError||t.load}</p></section>;
  const threshold=data.reward?.threshold??data.rules.threshold;
  const progress=Math.min(100,Math.round(data.account.points/threshold*100));
  const remaining=Math.max(0,threshold-data.account.points);
  const transactions=data.transactions.slice(0,8).map(entry=>entry.demo_code?{...entry,demo_code:null}:entry);
  const dateFormat=new Intl.DateTimeFormat(language==='ar'?'ar-PS':'en',{dateStyle:'medium'});

  async function submitCode(event){
    event.preventDefault();setLoading(true);setStatus(null);
    try{
      await api('/loyalty/demo-code','POST',{code:code.trim().toUpperCase()});
      await refresh();setCode('');setStatus({message:t.codeSuccess,error:false});
    }catch(error){setStatus({message:error.message,error:true});}
    finally{setLoading(false);}
  }
  async function submitAuth(event){
    event.preventDefault();setLoading(true);setStatus(null);
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    try{
      const account=await api(register?'/register':'/login','POST',fields);
      onUser(account);setShowAuth(false);setStatus({message:t.logged,error:false});
      setData(await api('/loyalty-page'));
    }catch(error){setStatus({message:error.message,error:true});}
    finally{setLoading(false);}
  }

  return <section className={'loyaltyPage '+(language==='ar'?'lp-ar':'lp-en')} dir={language==='ar'?'rtl':'ltr'}>
    <div className="lp-topline">
      <div className="lp-top-actions">
        <button type="button" className="lp-language" onClick={()=>{const next=language==='ar'?'en':'ar';setLanguage(next);onLanguage?.(next);}}>{t.language}</button>
        <button type="button" className="lp-notification-button" aria-label={t.notices} aria-expanded={notificationOpen} onClick={()=>setNotificationOpen(!notificationOpen)}>🔔{offers.length>0&&<span className="lp-badge">{offers.length}</span>}</button>
        {notificationOpen&&<div className="lp-notification-panel"><strong>{t.offers}</strong>{!isCustomer?<p>{t.offersGuest}</p>:!data.marketing?<p>{t.offersConsent}</p>:offersError?<p role="status">{offersError}</p>:offers.length===0?<p>{t.noOffers}</p>:offers.map(offer=><article key={offer.id}><b>{offer.title}</b><p>{offer.body}</p><small>{dateFormat.format(offer.expires)}</small></article>)}<a href={isCustomer?'/membership':'#loyalty-auth'} onClick={event=>{if(!isCustomer){event.preventDefault();setShowAuth(true);setNotificationOpen(false);}}}>{t.enable}</a></div>}
      </div>
    </div>
    <div className="lp-main">
      <section className="lp-card" aria-labelledby="lp-title">
        <div className="lp-heading-row">
          <div className="lp-heading-copy"><span className="lp-eyebrow">{t.eyebrow}</span><h1 id="lp-title">{t.title}</h1><p>{t.intro}</p></div>
          <div className="lp-balance" aria-live="polite"><strong>{new Intl.NumberFormat(language==='ar'?'ar-u-nu-arab':'en').format(data.account.points)}</strong><span>{t.points}</span></div>
        </div>
        <div className="lp-progress" role="progressbar" aria-label={t.goal+' '+threshold+' '+t.points} aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}><span style={{width:progress+'%'}}/></div>
        <div className="lp-progress-caption"><span>{progress}%</span><span>{t.goal} {threshold} {t.points}</span></div>
        {data.guest&&<div className="lp-guest-note"><strong>{t.guest}</strong><p>{t.guestHint}</p></div>}
        <form className="lp-code-form" onSubmit={submitCode}>
          <label htmlFor="lp-code">{t.enter}</label>
          <div className="lp-form-row"><input id="lp-code" dir="ltr" autoComplete="off" maxLength="7" pattern="BON-(00[1-9]|010)" placeholder={t.placeholder} value={code} onChange={event=>setCode(event.target.value.toUpperCase())} required/><button type="submit" disabled={loading}>{loading?t.checking:t.add}</button></div>
        </form>
        {status&&<p className={'lp-status '+(status.error?'is-error':'')} role="status">{status.message}</p>}
        {loadError&&<p className="lp-status is-error" role="alert">{loadError}</p>}
      </section>
      <nav className="lp-shortcuts" aria-label="Loyalty links"><a href="/claim">QR: {t.purchase}</a>{isCustomer&&<><a href="/rewards">{t.coupons}</a><a href="/membership">{t.member}</a></>}</nav>
      <div className="lp-secondary-grid">
        <section className="lp-panel lp-reward-panel"><div className="lp-panel-heading"><span aria-hidden="true">✦</span><h2>{t.reward}</h2></div>{data.reward?<><strong className="lp-reward-ready">{t.rewardReady} · {data.reward.discount}%</strong><p>{t.couponHint}</p><code>{data.reward.id}</code></>:data.guest&&remaining===0?<p>{t.guestReward}</p>:<p>{t.rewardProgress.replace('{n}',remaining)}</p>}{!isCustomer&&<button className="lp-secondary-action" type="button" onClick={()=>setShowAuth(true)}>{t.register} / {t.signin}</button>}</section>
        <section className="lp-panel lp-coupon-panel"><div className="lp-panel-heading"><span aria-hidden="true">◇</span><h2>{t.coupons}</h2></div>{data.reward?<article className="lp-coupon"><div><strong>{t.rewardReady} · {data.reward.discount}%</strong><small>{t.couponHint}</small></div><code>{data.reward.id}</code></article>:<p>{t.noCoupons}</p>}<a className="lp-secondary-action" href={isCustomer?'/membership':'#loyalty-auth'} onClick={event=>{if(!isCustomer){event.preventDefault();setShowAuth(true);}}}>{isCustomer?t.enable:t.login}</a></section>
      </div>
      <section className="lp-panel lp-history"><div className="lp-panel-heading"><span aria-hidden="true">↺</span><h2>{t.transactions}</h2></div>{transactions.length?<ul>{transactions.map((entry,index)=><li key={entry.demo_code||entry.purchase||entry.created+'-'+index}><span>{entry.demo_code?t.promo+' '+entry.demo_code:entry.purchase?t.purchase+' #'+entry.purchase:t.member?'Member points':t.recent}</span><strong>+{entry.points} {t.points}</strong><small>{dateFormat.format(entry.created)}</small></li>)}</ul>:<p>{t.noActivity}</p>}</section>
      <section className="lp-panel lp-offers"><div className="lp-panel-heading"><span aria-hidden="true">◇</span><h2>{t.offers}</h2></div>{!isCustomer?<p>{t.offersGuest}</p>:!data.marketing?<p>{t.offersConsent}</p>:offersError?<p role="status">{offersError}</p>:offers.length===0?<p>{t.noOffers}</p>:<div className="lp-offer-list">{offers.map(offer=><article key={offer.id}><span aria-hidden="true">✧</span><div><strong>{offer.title}</strong><p>{offer.body}</p><small>{dateFormat.format(offer.expires)}</small></div></article>)}</div>}<a className="lp-secondary-action" href={isCustomer?'/membership':'#loyalty-auth'} onClick={event=>{if(!isCustomer){event.preventDefault();setShowAuth(true);}}}>{t.enable}</a></section>
      {showAuth&&<section className="lp-panel lp-auth" id="loyalty-auth"><div className="lp-panel-heading"><h2>{t.login}</h2><button type="button" className="lp-close" onClick={()=>setShowAuth(false)} aria-label={t.later}>×</button></div><form onSubmit={submitAuth}>{register&&<label>{t.name}<input name="name" maxLength="80" autoComplete="name" required/></label>}<label>{t.phone}<input name="phone" type="tel" autoComplete="tel" required/></label><label>{t.password}<input name="password" type="password" minLength={register?8:undefined} maxLength="128" autoComplete={register?'new-password':'current-password'} required/></label><button type="submit" disabled={loading}>{loading?t.checking:register?t.create:t.logIn}</button></form><button className="lp-auth-switch" type="button" onClick={()=>setRegister(!register)}>{register?t.switchLogin:t.switchRegister}</button><button className="lp-auth-switch" type="button" onClick={()=>setShowAuth(false)}>{t.later}</button></section>}
      <a className="lp-quiz-link" href="/quiz">{t.visitAdvisor} →</a>
    </div>
  </section>;
}

import React, {useEffect,useRef,useState} from 'react';
import {api,date,History,Intro,Notice,Task,useLoad} from './main.jsx';
import {CustomerOffers,StaffCampaigns} from './offers-ui.jsx';
import './membership.css';

export function ScanCode({onCode}) {
  const video = useRef(null);
  const [scanning,setScanning] = useState(false);
  const [message,setMessage] = useState('');
  const callback = useRef(onCode);
  callback.current = onCode;
  useEffect(() => {
    if (!scanning) return;
    let active = true;
    let stream;
    let frame;
    async function scan() {
      try {
        const detector = new window.BarcodeDetector({formats:['qr_code']});
        stream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
        if (!active) {
          stream.getTracks().forEach(track => track.stop());
          return;
        }
        const preview = video.current;
        preview.srcObject = stream;
        await preview.play();
        const read = async () => {
          try {
            if (!active) return;
            const [result] = await detector.detect(preview);
            if (!active) return;
            if (result) {
              callback.current(result.rawValue);
              setScanning(false);
              return;
            }
            frame = requestAnimationFrame(read);
          } catch {
            if (active) cameraError();
          }
        };
        frame = requestAnimationFrame(read);
      } catch {
        if (active) cameraError();
      }
    }
    function cameraError() {
      setMessage('تعذّر استخدام الكاميرا. أدخل الرمز يدويًا.');
      setScanning(false);
    }
    scan();
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      stream?.getTracks().forEach(track => track.stop());
    };
  },[scanning]);
  if (!window.BarcodeDetector || !navigator.mediaDevices?.getUserMedia) return null;
  return <div className="scan-code">
    <button type="button" className="outline" onClick={() => {setMessage('');setScanning(!scanning);}}>{scanning ? 'إيقاف الكاميرا' : 'مسح رمز بالكاميرا'}</button>
    {scanning && <video ref={video} muted playsInline aria-label="معاينة الكاميرا"/>}
    {message && <p role="status">{message}</p>}
  </div>;
}

export function MembershipCard() {
  const {data,error,setData} = useLoad('/membership');
  if (!data) return <section className="wrap"><Notice>{error || 'جارٍ تحميل بطاقة العضوية…'}</Notice></section>;
  const {count,rules} = data;
  return <section className="wrap narrow">
    <Intro title="بطاقة الولاء"/>
    <article className="panel membership-card">
      <img className="membership-logo" src="/brand-profile.jpg" alt="بن و بندق"/>
      <h2>{data.name}</h2>
      <p>عضوية فعّالة · {data.points} نقطة</p>
      <img className="membership-qr" src={data.image} alt="رمز QR للعضوية للعرض على الموظف"/>
      <p>رقم العضوية <code dir="ltr">{data.code}</code></p>
    </article>
    {rules.label && <section className="panel">
      <h2>أختام الشراء</h2>
      <p>{count} من {rules.required} · باقي {Math.max(0,rules.required-count)} للحصول على {rules.label}</p>
      <progress aria-label="التقدم في الأختام" value={Math.min(count,rules.required)} max={rules.required}/>
      <div className="stamp-grid" aria-hidden="true">{Array.from({length:rules.required},(_,index) =>
        <span key={index} className={index<count ? 'stamped' : ''}>{index<count ? '✓' : '○'}</span>)}</div>
    </section>}
    <section className="panel">
      <h2>المكافآت المتاحة</h2>
      {data.pointsReward && <p><a href="/rewards">خصم {data.pointsReward.discount}٪ من نقاطك</a></p>}
      <History rows={data.rewards} render={r => <><strong>{r.label}</strong><span>تنتهي {date(r.expires)}</span><code dir="ltr">{r.code}</code></>}/>
    </section>
    <section className="panel">
      <h2>خصوصية العروض</h2>
      <Task>{(run,busy) => <button className="outline" disabled={busy} onClick={() => run(async () => {
        const preferences = await api('/membership/preferences','PUT',{marketing:!data.marketing});
        setData({...data,...preferences});
        return 'تم حفظ تفضيلاتك.';
      })}>{data.marketing ? 'إلغاء الموافقة على العروض' : 'الموافقة على تلقي العروض'}</button>}</Task>
      {data.wallets.appleLocation && <Task>{(run,busy) => <button className="outline" disabled={busy} onClick={() => run(async () => {
        const preferences = await api('/membership/preferences','PUT',{marketing:data.marketing,appleLocation:!data.appleLocation});
        setData({...data,...preferences});
        return 'تم حفظ تفضيلاتك.';
      })}>{data.appleLocation ? 'إيقاف اقتراح البطاقة بالقرب من المحل' : 'السماح باقتراح بطاقة Apple Wallet بالقرب من المحل'}</button>}</Task>}
    </section>
    {(data.wallets.apple || data.wallets.google || data.pushKey) && <section className="panel">
      {data.wallets.apple && <a className="button outline" href="/api/membership/apple-wallet">إضافة إلى Apple Wallet</a>}
      {data.wallets.google && <Task>{(run,busy) => <button className="outline" disabled={busy} onClick={() => run(async () => {
        const {url} = await api('/membership/google-wallet','POST');
        window.location.assign(url);
      })}>إضافة إلى Google Wallet</button>}</Task>}
      {data.pushKey && 'PushManager' in window && 'Notification' in window && <PushControls publicKey={data.pushKey}/>}
    </section>}
    <CustomerOffers consent={data.marketing}/>
    <a href="/loyalty">العودة إلى حساب الولاء</a>
  </section>;
}

function PushControls({publicKey}) {
  const [enabled,setEnabled] = useState(Notification.permission === 'granted');
  return <Task>{(run,busy) => <>
    <button className="outline" disabled={busy} onClick={() => run(async () => {
      await navigator.serviceWorker.register('/sw.js');
      if (await Notification.requestPermission() !== 'granted') throw new Error('لم يسمح المتصفح بالإشعارات.');
      const registration = await navigator.serviceWorker.ready;
      const existing = await registration.pushManager.getSubscription();
      const subscription = existing ?? await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
      try { await api('/membership/push','PUT',subscription.toJSON()); }
      catch (error) {
        if (!existing) await subscription.unsubscribe();
        throw error;
      }
      setEnabled(true);
      return 'تم تفعيل الإشعارات على هذا الجهاز.';
    })}>تفعيل الإشعارات على هذا الجهاز</button>
    <button className="outline" disabled={busy} onClick={() => run(async () => {
      await api('/membership/push','DELETE');
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription && enabled) await subscription.unsubscribe();
      setEnabled(false);
      return 'تم إلغاء إشعارات هذا الحساب.';
    })}>إيقاف الإشعارات لكل أجهزتي</button>
  </>}</Task>;
}

export function StaffMembership({onPurchase}) {
  const settings = useLoad('/staff/membership');
  const [code,setCode] = useState('');
  const [account,setAccount] = useState(null);
  const [days,setDays] = useState(18);
  const analytics = useLoad('/staff/membership/analytics?days='+days);
  const stats = analytics.data;
  return <section className="adminGrid">
    <div className="panel">
      <h2>البحث عن عضوية</h2>
      <Task>{(run,busy) => <form onSubmit={event => {
        event.preventDefault();
        const submitted = code.trim();
        run(async () => setAccount({...await api('/staff/membership/lookup','POST',{code:submitted}),code:submitted}));
      }}>
        <label>رمز العضوية<input required disabled={busy} dir="ltr" value={code} onChange={event => {setCode(event.target.value);setAccount(null);}}/></label>
        <button disabled={busy}>بحث</button>
      </form>}</Task>
      <ScanCode onCode={value => {setCode(value);setAccount(null);}}/>
      {account && account.code === code.trim() && <>
        <p>{account.name} · {account.points} نقطة · {account.count} ختم</p>
        <button className="outline" onClick={() => onPurchase(account)}>إنشاء رمز شراء لهذه العضوية</button>
        <h3>مكافآت الأختام</h3>
        <Task>{(run,busy) => <History rows={account.rewards} render={reward => <>
          <span>{reward.label} · تنتهي {date(reward.expires)}</span>
          <button className="outline" disabled={busy} onClick={() => {
            if (confirm('استبدال مكافأة '+reward.label+' للزبون '+account.name+'؟')) run(async () => {
              await api('/staff/membership/redeem','POST',{code:reward.code,member:code.trim()});
              setAccount(previous => previous && {...previous,rewards:previous.rewards.filter(item => item.code !== reward.code)});
              return 'تم استبدال المكافأة.';
            });
          }}>استبدال</button>
        </>}/>}</Task>
        <h3>سجل الأختام</h3>
        <History rows={account.history} render={row => <><span>شراء رقم {row.purchase}</span><span>{date(row.created)}</span></>}/>
      </>}
    </div>
    <div>
      {settings.data?.canConfigure && <section className="panel">
        <h2>إعدادات الأختام</h2>
        <Task>{(run,busy) => <form onSubmit={event => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          run(async () => {
            const rules = await api('/staff/membership/rules','PUT',{label:values.get('label'),required:Number(values.get('required')),days:Number(values.get('days'))});
            settings.setData({...settings.data,rules});
            return 'تم حفظ إعدادات الأختام.';
          });
        }}>
          <label>اسم المكافأة (اتركه فارغًا لإيقاف الأختام)<input name="label" maxLength="100" defaultValue={settings.data.rules.label}/></label>
          <label>عدد الأختام<input name="required" type="number" min="1" max="50" required defaultValue={settings.data.rules.required}/></label>
          <label>صلاحية المكافأة بالأيام<input name="days" type="number" min="1" max="365" required defaultValue={settings.data.rules.days}/></label>
          <button disabled={busy}>حفظ الإعدادات</button>
        </form>}</Task>
      </section>}
      <section className="panel">
        <h2>إحصاءات الولاء</h2>
        <form onSubmit={event => {event.preventDefault();setDays(Number(new FormData(event.currentTarget).get('days')));}}>
          <label>مدة النشاط بالأيام<input name="days" type="number" required min="1" max="365" defaultValue={days}/></label>
          <button className="outline">تحديث</button>
        </form>
        <p>يُحسب النشاط من تاريخ آخر عملية شراء مؤكّدة.</p>
        {stats ? <dl className="membership-stats">{[
          ['الزبائن المسجّلون',stats.customers],['النشطون',stats.active],['العائدون',stats.returning],['غير النشطين',stats.inactive],
          ['دون مشتريات',stats.customers-stats.purchased],['المشتريات المؤكّدة',stats.purchases],['الأختام الصادرة',stats.stamps],
          ['مكافآت الأختام المكتسبة',stats.earned],['مكافآت الأختام المستبدلة',stats.redeemed],
          ['نسبة العودة من الزبائن الذين اشتروا',stats.purchased ? Math.round(100*stats.returning/stats.purchased)+'٪' : '—']
        ].map(([label,value]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>)}</dl> :
          <Notice>{analytics.error || 'جارٍ تحميل الإحصاءات…'}</Notice>}
      </section>
      {settings.data?.canConfigure && <StaffCampaigns/>}
    </div>
  </section>;
}

export function WebsiteShare() {
  const {data,error} = useLoad('/share');
  const url = data?.url;
  return <section className="wrap narrow">
    <Intro title="مشاركة موقع بن و بندق"/>
    {!url ? <Notice>{error || (data ? 'رمز المشاركة متاح بعد ضبط عنوان الموقع العام.' : 'جارٍ تحميل رابط المشاركة…')}</Notice> : <>
      <article className="panel share-poster">
        <img className="membership-logo" src="/brand-profile.jpg" alt="بن و بندق"/>
        <h2>قهوتك المفضلة، ومكافآتك بانتظارك</h2>
        <p>امسح الرمز وانضم إلى برنامج الولاء</p>
        <img className="membership-qr" src="/api/share/qr/png" alt="رمز QR للموقع العام"/>
        <a dir="ltr" href={url}>{url}</a>
      </article>
      <div className="tabs">
        <Task>{(run,busy) => <>
          {navigator.clipboard && <button className="outline" disabled={busy} onClick={() => run(async () => {
            await navigator.clipboard.writeText(url);
            return 'تم نسخ الرابط.';
          })}>نسخ الرابط</button>}
          {navigator.share && <button className="outline" disabled={busy} onClick={() => run(async () => {
            try { await navigator.share({title:'بن و بندق',url}); }
            catch (error) { if (error.name !== 'AbortError') throw error; }
          })}>مشاركة</button>}
        </>}</Task>
        <a className="button outline" href={'https://wa.me/?text='+encodeURIComponent(url)}>واتساب</a>
        <a className="button outline" href="/api/share/qr/png?download=1">تنزيل PNG</a>
        <a className="button outline" href="/api/share/qr/svg?download=1">تنزيل SVG</a>
        <button className="outline" onClick={() => print()}>طباعة الملصق</button>
      </div>
    </>}
    <p>لإضافة الموقع إلى هاتفك، افتح قائمة المتصفح واختر «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق» إذا ظهر الخيار.</p>
  </section>;
}

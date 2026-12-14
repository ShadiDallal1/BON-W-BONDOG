import React,{useEffect,useState} from 'react';
import {api,date,History,Notice,Task,useLoad} from './main.jsx';

export function CustomerOffers({consent}) {
  const [data,setData] = useState(null);
  const [error,setError] = useState('');
  const [nearby,setNearby] = useState(null);
  useEffect(() => {
    let active = true;
    setError('');
    setNearby(null);
    api('/membership/offers','POST').then(value => {
      if (active) setData(value);
    },failure => {if (active) setError(failure.message);});
    return () => {active = false;};
  },[consent]);
  if (!data) return error && <Notice>{error}</Notice>;
  return <section className="panel">
    <h2>عروض العضوية</h2>
    {error && <Notice>{error}</Notice>}
    <Task>{(run,busy) => <form onSubmit={event => {
      event.preventDefault();
      const birthday = new FormData(event.currentTarget).get('birthday');
      run(async () => {
        await api('/membership/birthday','PUT',{birthday});
        setData(await api('/membership/offers','POST'));
        return 'تم حفظ تفضيل عيد الميلاد.';
      });
    }}>
      <label>شهر ويوم الميلاد اختياريًا (MM-DD)<input name="birthday" dir="ltr" placeholder="MM-DD" pattern="[0-9]{2}-[0-9]{2}" defaultValue={data.birthday}/></label>
      <button className="outline" disabled={busy}>حفظ أو إزالة تاريخ الميلاد</button>
    </form>}</Task>
    {consent && <History rows={data.offers} render={offer => <>
      <strong>{offer.title}</strong><span>{offer.body}</span><small>ينتهي {date(offer.expires)}</small>
    </>}/>}
    {consent && data.nearby && navigator.geolocation && <Task>{(run,busy) => <>
      <p>يُستخدم موقعك مرة واحدة عند طلب البحث عن عرض قريب.</p>
      <button className="outline" disabled={busy} onClick={() => run(async () => {
        const position = await new Promise((resolve,reject) => navigator.geolocation.getCurrentPosition(
          resolve,() => reject(new Error('تعذّر الحصول على الموقع.')), {timeout:10000}));
        const offer = await api('/membership/nearby','POST',{lat:position.coords.latitude,lon:position.coords.longitude});
        setNearby(offer);
        return offer ? 'تم العثور على عرض قريب.' : 'لا يوجد عرض قريب متاح حاليًا.';
      })}>التحقق من العروض القريبة</button>
      {nearby && <p><strong>{nearby.title}</strong> · {nearby.body} · ينتهي {date(nearby.expires)}</p>}
    </>}</Task>}
  </section>;
}

const campaignKinds = {promotion:'عرض عام', birthday:'عيد ميلاد', return:'عودة الزبائن', nearby:'عرض قريب'};

export function StaffCampaigns() {
  const {data,error,setData} = useLoad('/staff/campaigns');
  const [kind,setKind] = useState('promotion');
  const refresh = async () => setData(await api('/staff/campaigns'));
  return <section className="panel">
    <h2>حملات العروض</h2>
    <Task>{(run,busy) => <form onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = new FormData(form);
      run(async () => {
        await api('/staff/campaigns','POST',{
          kind,title:fields.get('title'),body:fields.get('body'),
          starts:+new Date(fields.get('starts')),expires:+new Date(fields.get('expires')),
          inactiveDays:Number(fields.get('inactiveDays')),lat:Number(fields.get('lat')),
          lon:Number(fields.get('lon')),radius:Number(fields.get('radius'))
        });
        form.reset();
        setKind('promotion');
        await refresh();
        return 'تم حفظ الحملة.';
      });
    }}>
      <label>نوع العرض<select value={kind} onChange={event => setKind(event.target.value)}>
        {Object.entries(campaignKinds).map(([value,label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <label>العنوان<input name="title" maxLength="100" required/></label>
      <label>تفاصيل العرض<textarea name="body" maxLength="500" required/></label>
      <label>البداية بتوقيت جهازك<input name="starts" type="datetime-local" required/></label>
      <label>النهاية بتوقيت جهازك<input name="expires" type="datetime-local" required/></label>
      {kind === 'return' && <label>مدة الغياب بالأيام<input name="inactiveDays" type="number" min="1" max="365" defaultValue="18" required/></label>}
      {kind === 'nearby' && <>
        <label>خط العرض<input name="lat" type="number" step="any" min="-90" max="90" required/></label>
        <label>خط الطول<input name="lon" type="number" step="any" min="-180" max="180" required/></label>
        <label>نطاق العرض بالمتر<input name="radius" type="number" min="25" max="10000" required/></label>
      </>}
      <button disabled={busy}>إنشاء الحملة</button>
    </form>}</Task>
    {data ? <Task>{(run,busy) => <History rows={data} render={campaign => <>
      <span>{campaign.title} · {campaignKinds[campaign.kind]} · {campaign.views} حساب استلم العرض</span>
      <small>{date(campaign.starts)} — {date(campaign.expires)}</small>
      {!campaign.stopped && campaign.expires>Date.now() && <button disabled={busy} className="outline" onClick={() => run(async () => {
        await api('/staff/campaigns/'+campaign.id+'/stop','POST');
        await refresh();
        return 'تم إيقاف الحملة.';
      })}>إيقاف الحملة</button>}
    </>}/>}</Task> : <Notice>{error || 'جارٍ تحميل الحملات…'}</Notice>}
  </section>;
}

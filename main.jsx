import React, {useEffect,useState} from 'react';
import LoyaltyPage from './loyalty-page.jsx';
import {createRoot} from 'react-dom/client';
import {Staff} from './staff.jsx';
import {MembershipCard,ScanCode,WebsiteShare} from './membership-ui.jsx';
import './style.css';

export async function api(path, method='GET', data) {
  const response = await fetch('/api'+path,{method,...(method === 'GET' ? {} : {
    headers:{'Content-Type':'application/json'},body:JSON.stringify(data ?? {})
  })});
  const result = await response.json();
  if (!response.ok) throw new Error(ar(result.error));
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
export const money = (amount,currency) => new Intl.NumberFormat('ar-PS',{style:'currency',currency,maximumFractionDigits:2}).format(amount);
export const date = value => new Date(value).toLocaleString('ar-PS');
const words = {
  'Coffee':'قهوة','Nuts':'مكسرات','All':'الكل','Hot':'ساخنة','Iced':'مثلجة',
  'Light':'خفيفة','Medium':'متوسطة','Strong':'قوية','Not sweet':'من دون حلاوة','Slightly sweet':'حلاوتها خفيفة','Medium sweet':'حلاوتها متوسطة','Very sweet':'حلوة جداً',
  'With milk':'مع الحليب','Without milk':'من دون حليب','Chocolate':'شوكولاتة','Caramel':'كراميل','Nutty':'بنكهة المكسرات','Classic coffee flavor':'نكهة القهوة الأصيلة','Mild':'خفيف','Balanced':'متوازن','Intense':'قوي','Creamy':'كريمية','No preference':'ما عندي تفضيل',
  'White Mocha':'\u0648\u0627\u064a\u062a \u0645\u0648\u0643\u0627','Espresso':'\u0625\u0633\u0628\u0631\u064a\u0633\u0648','Nescafe':'\u0646\u0633\u0643\u0627\u0641\u064a\u0647','Mocha':'\u0645\u0648\u0643\u0627','Americano':'\u0623\u0645\u0631\u064a\u0643\u0627\u0646\u0648','Iced Latte':'\u0622\u064a\u0633 \u0644\u0627\u062a\u064a\u0647','Iced Spanish Latte':'\u0622\u064a\u0633 \u0633\u0628\u0627\u0646\u064a\u0634 \u0644\u0627\u062a\u064a\u0647','Iced Americano':'\u0622\u064a\u0633 \u0623\u0645\u0631\u064a\u0643\u0627\u0646\u0648','Iced Mocha':'\u0622\u064a\u0633 \u0645\u0648\u0643\u0627','Iced Caramel Latte':'\u0622\u064a\u0633 \u0643\u0631\u0627\u0645\u064a\u0644 \u0644\u0627\u062a\u064a\u0647','Iced Vanilla Latte':'\u0622\u064a\u0633 \u0641\u0627\u0646\u064a\u0644\u0627 \u0644\u0627\u062a\u064a\u0647','Iced Hazelnut Latte':'\u0622\u064a\u0633 \u0628\u0646\u062f\u0642 \u0644\u0627\u062a\u064a\u0647','Iced Coffee Diet':'\u0622\u064a\u0633 \u0643\u0648\u0641\u064a \u062f\u0627\u064a\u062a','Roasted Almonds':'\u0644\u0648\u0632 \u0645\u062d\u0645\u0651\u0635','House Nut Mix':'\u062e\u0644\u0637\u0629 \u0645\u0643\u0633\u0631\u0627\u062a \u0627\u0644\u0645\u062d\u0644',
  'Regular / Large':'عادي / كبير','Espresso and milk':'إسبريسو وحليب','Black coffee':'قهوة سوداء','100 g / 250 g':'١٠٠ غ / ٢٥٠ غ','Contains almonds':'يحتوي على اللوز','Contains tree nuts':'يحتوي على مكسرات شجرية',
  'How strong do you like your coffee?':'كيف بتحب قهوتك؟','How strong do you like your coffee':'كيف بتحب قهوتك؟','How sweet do you prefer your coffee?':'بتحبها حلوة قديش؟','How sweet do you prefer your coffee':'بتحبها حلوة قديش؟','Do you prefer coffee with milk?':'بتفضّل قهوتك مع حليب؟','Do you prefer coffee with milk':'بتفضّل قهوتك مع حليب؟','What temperature do you prefer?':'بتحبها ساخنة ولا مثلجة؟','What temperature do you prefer':'بتحبها ساخنة ولا مثلجة؟','Which flavor profile do you prefer?':'أي نكهة بتحب؟','Which flavor profile do you prefer':'أي نكهة بتحب؟','How intense do you like the coffee taste?':'بتفضّل طعم القهوة قوي ولا خفيف؟','How intense do you like the coffee taste':'بتفضّل طعم القهوة قوي ولا خفيف؟','Do you prefer creamy or light drinks?':'بتحب المشروبات كريمية ولا خفيفة؟','Do you prefer creamy or light drinks':'بتحب المشروبات كريمية ولا خفيفة؟',
  'Purchase':'مشتريات','Reward redemption':'استبدال مكافأة','pending':'قيد الانتظار','claimed':'تم الاستلام','expired':'منتهي الصلاحية','Claimed':'تم الاستلام','Expired':'منتهي الصلاحية','Pending':'بانتظار الاستلام',
  'Silky espresso and milk with a rounded caramel finish.':'إسبريسو ناعم مع الحليب ولمسة كراميل متوازنة.',
  'A short, concentrated shot with a deep roast finish.':'جرعة إسبريسو مركّزة بتحميص غني.',
  'Cold espresso, creamy milk and rich chocolate over ice.':'إسبريسو بارد مع حليب كريمي وشوكولاتة غنية فوق الثلج.',
  'A smooth double shot with fine-textured steamed milk.':'جرعتان ناعمتان من الإسبريسو مع حليب مبخّر بقوام حريري.',
  'Slow-steeped coffee with a light body and a bright fruit finish.':'قهوة منقوعة على البارد، خفيفة بلمسة فاكهية منعشة.',
  'Whole almonds roasted for a crisp, toasty finish.':'حبّات لوز كاملة محمّصة بقوام مقرمش ونكهة غنية.',
  'A savory mix of almonds, cashews and pistachios.':'خلطة مالحة من اللوز والكاجو والفستق.',
  'Provide a valid ADMIN_PHONE and a 12–128 character ADMIN_PASSWORD.':'أدخل رقم هاتف صالحاً وكلمة مرور للإدارة من ١٢ إلى ١٢٨ حرفاً.',
  'ADMIN_PHONE belongs to an existing customer.':'رقم هاتف الإدارة مسجّل مسبقاً لحساب زبون.',
  'Send JSON.':'تعذّر إرسال البيانات. حاول مرة ثانية.','Staff access required.':'هذه الصفحة مخصّصة للموظفين.','Sign in to your customer account.':'سجّل الدخول إلى حسابك.',
  'Too many attempts. Try again in 15 minutes.':'محاولات كثيرة. جرّب مرة ثانية بعد ١٥ دقيقة.','Enter a name, phone number, and password of 8–128 characters.':'أدخل الاسم ورقم الهاتف وكلمة مرور من ٨ إلى ١٢٨ حرفاً.','This phone number already has an account.':'رقم الهاتف هذا مسجّل من قبل.','Incorrect account details.':'بيانات الدخول غير صحيحة.','Answer all questions. Refresh the quiz if its options changed.':'جاوب على كل الأسئلة. حدّث الصفحة إذا تغيّرت الخيارات.','Keep all questionnaire topics.':'حافظ على جميع أسئلة الاستبيان.','Enter valid, unique answers and weights from 1 to 10.':'أدخل إجابات مختلفة وصحيحة وأوزاناً من ١ إلى ١٠.','Enter a category, name, description and valid price.':'أدخل الفئة والاسم والوصف والسعر بشكل صحيح.','Product unavailable.':'المنتج غير متوفر.','The purchase QR is invalid.':'رمز QR للشراء غير صالح.','Purchase QR not found.':'لم نعثر على رمز QR للشراء.','This purchase QR has already been used.':'تم استخدام رمز QR هذا من قبل.','This purchase QR has expired.':'انتهت صلاحية رمز QR هذا.'
};
Object.assign(words,{
  'Update product characteristics before removing an answer in use. Add replacement answers first if needed.':'عدّل صفات المنتجات قبل حذف إجابة مستخدمة. أضف الإجابة البديلة أولاً عند الحاجة.',
  'Use an HTTPS image or upload a JPEG, PNG or WebP.':'استخدم رابط صورة HTTPS أو ارفع صورة JPEG أو PNG أو WebP.',
  'Choose a product characteristic for every questionnaire topic.':'اختار صفة للمنتج في كل موضوع من الاستبيان.',
  'Enter valid loyalty rules and a three-letter currency code.':'أدخل إعدادات ولاء صحيحة ورمز عملة من ثلاثة أحرف.',
  'Enter a positive purchase amount with up to two decimal places.':'أدخل مبلغ شراء أكبر من صفر وبحد أقصى منزلتين عشريتين.',
  'This purchase is below the minimum spend for one point.':'قيمة الشراء أقل من الحد المطلوب للحصول على نقطة.',
  'Customer not found.':'لم نعثر على حساب الزبون.','Reward not found.':'لم نعثر على المكافأة.',
  'This reward has already been redeemed.':'تم استبدال هذه المكافأة من قبل.','The customer has insufficient points.':'نقاط الزبون غير كافية.',
  'Endpoint not found.':'الصفحة المطلوبة غير موجودة.','Something went wrong. Please try again.':'حدث خطأ. حاول مرة ثانية.','Invalid JSON.':'تعذّر قراءة البيانات. حاول مرة ثانية.'
});
export const ar = value => words[value] ?? value;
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
  const {data:catalog}=useLoad('/catalog');
  return <div className="homePage">
    <section className="hero homeHero">
      <div className="heroType">
        <p className="eyebrow">بن وبندق · قهوة ومكسرات</p>
        <h1>قهوتك،<br/>على <span className="heroAccent">مزاجك.</span></h1>
        <p>جاوب كم سؤال، وبنساعدك تلاقي القهوة اللي بتحبها.</p>
        <div className="actions"><a className="button" href="/quiz">اختار قهوتك <span aria-hidden="true">↗</span></a><a className="button outline" href="https://cafe.bonwbondoq.com/ar" target="_blank" rel="noopener noreferrer">اكتشف قائمة الكوفي هاوس</a></div>
      </div>
      <div className="heroPhoto" role="img" aria-label="قهوة طازجة بفن اللاتيه"/>
    </section>
    {catalog && <div className="homeAdvisor"><Quiz catalog={catalog}/></div>}
    <div className="wrap homepage">
      <section className="discovery">
        <div><p className="eyebrow">القائمة</p><h2>شو نفسك تشرب اليوم؟</h2><p>تصفّح القهوة والمكسرات واطلب من المحل.</p><a href="https://cafe.bonwbondoq.com/ar" target="_blank" rel="noopener noreferrer">شوف القهوة والمكسرات <span aria-hidden="true">←</span></a></div>
        <div><p className="eyebrow">نادي الولاء</p><h2>كل ما بتمرّ علينا، بتجمع نقاط.</h2><p>امسح رمز QR على فاتورتك واجمع نقاط لمكافأتك الجاية.</p><a href="/loyalty">شوف مكافآتك <span aria-hidden="true">←</span></a></div>
      </section>
      <aside className="companyLink"><a href="https://bonwbondoq.com/" target="_blank" rel="noopener noreferrer">اكتشف عالم بن وبندق <span aria-hidden="true">↗</span></a><p>اكتشف علب القهوة الجاهزة ومنتجات بن وبندق، واطلبها لتصل لباب بيتك.</p></aside>
    </div>
  </div>;
}

function Card({product:p,currency,children,showPrice=true,recommendation=false}) {
  return <article className={recommendation || !showPrice ? 'card recommendationCard' : 'card'}>
    {p.image && <img loading="lazy" src={p.image} alt={ar(p.name)}/>}
    <div className="cardBody"><div className="spread"><h2>{ar(p.name)}</h2>{showPrice && <strong>{money(p.price,currency)}</strong>}</div>
    <p>{ar(p.description)}</p><small>{[p.sizes,p.notes].filter(Boolean).map(ar).join(' · ')}</small>
    {children}</div>
  </article>;
}
function Menu({catalog}) {
  const category = new URLSearchParams(location.search).get('category') === 'nuts' ? 'Nuts' : 'Coffee';
  const [filter,setFilter] = useState('All');
  const items = catalog.products.filter(p => p.category === category && (category === 'Nuts' || filter === 'All' || p.attributes.temperature?.includes(filter)));
  return <section className="wrap">
    <Intro title="قائمة المنتجات">تصفّح قائمتنا واطلب من المحل.</Intro>
    <div className="spread menuTools">
      <nav aria-label="فئة القائمة" className="tabs">
        {['Coffee','Nuts'].map(name => <a key={name} className={category === name ? 'selected' : ''} aria-current={category === name ? 'page' : undefined} href={name === 'Coffee' ? '/menu' : '/menu?category=nuts'}>{ar(name)}</a>)}
      </nav>
      {category === 'Coffee' && <label className="inline">درجة الحرارة <select value={filter} onChange={e=>setFilter(e.target.value)}><option value="All">الكل</option>{catalog.questions.find(q=>q.key === 'temperature').options.filter(option=>option !== catalog.questions.find(q=>q.key === 'temperature').neutral).map(option=><option key={option} value={option}>{ar(option)}</option>)}</select></label>}
    </div>
    <div className="cards">{items.map(p => <Card key={p.id} product={p} currency={catalog.rules.currency}/>)}</div>
    {!items.length && <p>ما في منتجات للعرض حالياً.</p>}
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
      <Intro title={best ? 'قهوتك الأقرب لذوقك' : 'اكتملت الأسئلة'}>شكراً إنك شاركتنا تفضيلاتك.</Intro>
      {best ? <>
        <div className="featured"><Card product={best.product} currency={catalog.rules.currency} showPrice={false} recommendation>
          <h3>ليش اخترناها إلك؟</h3>
          <p>{best.reasons.length ? 'هالقهوة بتناسب اختياراتك.' : 'هاي أقرب قهوة متوفرة حسب إجاباتك.'}</p>
          {!!best.reasons.length && <ul>{best.reasons.map(reason => <li key={reason}>{ar(reason.split(' — ')[0])} — {ar(reason.split(' — ').slice(1).join(' — '))}</li>)}</ul>}
          <small>{Object.values(best.product.attributes).flat().map(ar).join(' · ')}</small>
        </Card></div>
        {!!alternatives.length && <><h2>خيارات ثانية بتستاهل التجربة</h2><div className="cards recommendationCards">{alternatives.map(({product}) => <Card key={product.id} product={product} currency={catalog.rules.currency} showPrice={false}/>)}</div></>}
      </> : <p>تصفّح القائمة وشوف المنتجات المتوفرة.</p>}
      <div className="actions"><a href="https://cafe.bonwbondoq.com/ar" target="_blank" rel="noopener noreferrer" className="button">اكتشف قائمة الكوفي هاوس</a><button className="outline" onClick={() => setResults(null)}>غيّر إجاباتك</button></div>
    </section>;
  }
  return <section className="wrap narrow">
    <Intro title="مستشار القهوة">خلّينا نلاقي القهوة اللي بتناسب ذوقك.</Intro>
    <div className="panel">
      <p className="eyebrow">السؤال {step+1} من {catalog.questions.length}</p>
      <progress aria-label="التقدم في الأسئلة" value={step+1} max={catalog.questions.length}/>
      <h2>{({'How strong do you like your coffee?':'كيف بتحب قهوتك؟','How sweet do you prefer your coffee?':'بتحبها حلوة قديش؟','Do you prefer coffee with milk?':'بتفضّل قهوتك مع حليب؟','What temperature do you prefer?':'بتحبها ساخنة ولا مثلجة؟','Which flavor profile do you prefer?':'أي نكهة بتحب؟','How intense do you like the coffee taste?':'بتفضّل طعم القهوة قوي ولا خفيف؟','Do you prefer creamy or light drinks?':'بتحب المشروبات كريمية ولا خفيفة؟'})[q.label] ?? q.label}</h2>
      <div className="choices">{q.options.map(option => <button key={option} className={answers[q.key] === option ? 'selected' : 'outline'} aria-pressed={answers[q.key] === option} onClick={() => setAnswers({...answers,[q.key]:option})}>{ar(option)}</button>)}</div>
      <Task>{(run,busy) => <div className="spread">
        <button className="outline" disabled={!step || busy} onClick={() => setStep(step-1)}>رجوع</button>
        <button disabled={!answers[q.key] || busy} onClick={() => step+1 < catalog.questions.length ? setStep(step+1) : run(async () => setResults(await api('/recommend','POST',{answers})))}>{step+1 === catalog.questions.length ? 'ورّيني الأنسب' : 'التالي'}</button>
      </div>}</Task>
    </div>
  </section>;
}

function Auth({staff=false,onUser}) {
  const [register,setRegister] = useState(false);
  return <section className="wrap narrow">
    <Intro title={staff ? 'دخول الموظفين' : register ? 'انضم لنادي الولاء' : 'تسجيل الدخول لنادي الولاء'}/>
    <div className="panel">
      <Task>{(run,busy) => <form onSubmit={e => {
        e.preventDefault();
        const fields = Object.fromEntries(new FormData(e.currentTarget));
        run(async () => onUser(await api(register ? '/register' : '/login','POST',{...fields,staff})));
      }}>
        {register && <label>الاسم<input name="name" autoComplete="name" maxLength={80} required/></label>}
        <label>رقم الهاتف<input name="phone" type="tel" autoComplete="tel" required/></label>
        <label>كلمة المرور<input name="password" type="password" autoComplete={register ? 'new-password' : 'current-password'} minLength={register ? 8 : undefined} maxLength={128} required/></label>
        <button disabled={busy}>{register ? 'إنشاء حساب' : 'تسجيل الدخول'}</button>
      </form>}</Task>
      {!staff && <p><button className="textButton" onClick={() => setRegister(!register)}>{register ? 'عندك حساب؟ سجّل دخولك' : 'جديد معنا؟ أنشئ حساباً'}</button></p>}
    </div>
  </section>;
}

export function Reward({reward,rules}) {
  return <article className="reward">
    <h2>خصم {reward?.discount ?? rules.discount}% على مشترياتك الجاية</h2>
    <p>{reward ? 'مكافأتك جاهزة · ورّجي الرمز للموظف عند المحاسبة.' : 'اجمع '+rules.threshold+' نقطة لتحصل على مكافأتك.'}</p>
    {reward && <code>{reward.id}</code>}
  </article>;
}

function Loyalty({rewardsOnly}) {
  const {data,error} = useLoad('/loyalty');
  if (!data) return <section className="wrap"><Notice>{error || 'جارٍ تحميل حسابك…'}</Notice></section>;
  const {account,rules,reward,transactions,redeemed} = data;
  return <section className="wrap">
    <Intro title={rewardsOnly ? 'مكافآتك' : 'حساب الولاء'}>أهلاً {account.name}، نورتنا.</Intro>
    <nav className="tabs" aria-label="صفحات الولاء"><a className={!rewardsOnly ? 'selected' : ''} href="/loyalty">النقاط</a><a className={rewardsOnly ? 'selected' : ''} href="/rewards">المكافآت</a><a href="/membership">بطاقة الولاء</a></nav>
    {!rewardsOnly && <p><a href="/claim">مسح رمز الشراء أو إدخاله</a></p>}
    {!rewardsOnly && <div className="panel points">
      <strong className="balance"><bdi>{account.points}</bdi> <small>نقطة</small></strong>
      <progress aria-label="التقدم نحو المكافأة" value={Math.min(account.points,reward?.threshold ?? rules.threshold)} max={reward?.threshold ?? rules.threshold}/>
      <p>{reward ? 'مبروك! حصلت على خصم '+reward.discount+'٪.' : 'باقي لك '+(rules.threshold-account.points)+' نقطة على الخصم الجاي.'}</p>
      <small>بتجمع نقطة مقابل كل {money(rules.spend,rules.currency)} بتصرفها بالمحل.</small>
    </div>}
    <Reward reward={reward} rules={rules}/>
    {!rewardsOnly && <section className="panel"><h2>حركة النقاط</h2><History rows={transactions} render={t => <><span>{t.purchase ? 'مشتريات رقم '+t.purchase : 'استبدال مكافأة'}</span><strong>{t.points > 0 ? '+' : ''}{t.points} نقطة</strong><small>{date(t.created)}</small></>}/></section>}
    <section className="panel"><h2>المكافآت المستبدلة</h2><History rows={redeemed} render={r => <><strong>خصم {r.discount}٪</strong><small>{date(r.redeemed)}</small></>}/></section>
  </section>;
}
export function History({rows,render}) {
  return rows.length ? <ul className="history">{rows.map((row,index) => <li key={row.id ?? index}>{render(row)}</li>)}</ul> : <p>ما في أي حركة لحد الآن.</p>;
}

function Claim() {
  const [key,setKey] = useState(new URLSearchParams(location.search).get('token'));
  const [earned,setEarned] = useState(null);
  const [stamped,setStamped] = useState(false);
  const [code,setCode] = useState('');
  function readCode(value) {
    let token = value.trim();
    if (!/^[a-f0-9]{64}$/.test(token)) {
      try {
        const url = new URL(token);
        token = url.origin === location.origin && url.pathname === '/claim' ? url.searchParams.get('token') : '';
      } catch { token = ''; }
    }
    return /^[a-f0-9]{64}$/.test(token) ? token : '';
  }
  return <section className="wrap narrow">
    <Intro title="اجمع نقاطك">استخدم رمز QR الخاص بعملية الشراء من المحل.</Intro>
    <div className="panel">
      {earned != null ? <><h2>مبروك! جمعت {earned} نقطة ولاء.</h2>{stamped && <p className="stamp-added" role="status">✓ أُضيف ختم إلى <a href="/membership">بطاقة الولاء</a>.</p>}<a className="button" href="/loyalty">شوف نقاطك</a></> :
        key ? <Task>{(run,busy) => <button disabled={busy} onClick={() => run(async () => {
          const result = await api('/claim','POST',{token:key});
          history.replaceState(null,'','/claim');
          setKey(null);
          setEarned(result.earned);
          setStamped(!!result.stamped);
        })}>تأكيد الشراء وجمع النقاط</button>}</Task> : <>
          <p>امسح رمز QR اللي أعطاك إياه الموظف للبدء.</p>
          <ScanCode onCode={setCode}/>
          <form onSubmit={event => {event.preventDefault();setKey(readCode(code));}}>
            <label>رمز الشراء أو رابطه<input dir="ltr" required value={code} onChange={event => setCode(event.target.value)}/></label>
            {code && !readCode(code) && <p>أدخل رمز شراء صالحًا لهذا الموقع.</p>}
            <button disabled={!readCode(code)}>متابعة</button>
          </form>
        </>}
    </div>
  </section>;
}

function CatalogPage({path,user}) {
  const {data,error,setData} = useLoad('/catalog');
  if (!data) return <section className="wrap"><Notice>{error || 'جارٍ التحميل…'}</Notice></section>;
  if (path === '/menu') return <Menu catalog={data}/>;
  if (path === '/quiz') return <Quiz catalog={data}/>;
  return <Staff catalog={data} refresh={async () => setData(await api('/catalog'))} user={user}/>;
}

function App() {
  const path = location.pathname.replace(/\/+$/,'') || '/';
  const [loyaltyLanguage,setLoyaltyLanguage] = useState('ar');
  const {data:user,error,setData:setUser} = useLoad('/session');
  const admin = path === '/staff';
  const loyalty = ['/loyalty','/rewards','/claim','/membership'].includes(path);
  let page;
  if (path === '/loyalty') page = <LoyaltyPage user={user} onUser={setUser} onLanguage={setLoyaltyLanguage}/>;
  else if (path === '/') page = <Home/>;
  else if (path === '/share') page = <WebsiteShare/>;
  else if (['/menu','/quiz'].includes(path)) page = <CatalogPage path={path}/>;
  else if (loyalty || admin) {
    if (user === undefined && !error) page = <div className="wrap"><Notice>جارٍ التحميل…</Notice></div>;
    else if (error) page = <div className="wrap"><Notice>{error}</Notice></div>;
    else if (user?.role !== (admin ? 'staff' : 'customer')) page = <Auth staff={admin} onUser={setUser}/>;
    else if (admin) page = <CatalogPage path={path} user={user}/>;
    else if (path === '/claim') page = <Claim/>;
    else if (path === '/membership') page = <MembershipCard/>;
    else page = <Loyalty rewardsOnly={path === '/rewards'}/>;
  } else page = <section className="wrap"><Intro title="الصفحة غير متوفرة"/><a href="/">العودة للرئيسية</a></section>;

  return <>
    <header className="top"><div className="shell">
      <a className="brand" href="/" aria-label="بن و بندق — الصفحة الرئيسية"><img className="brandLogo" src="/brand-profile.jpg" alt="شعار بن و بندق"/></a>
      <nav aria-label="القائمة الرئيسية"><a aria-current={path === '/quiz' ? 'page' : undefined} href="/quiz">{path === '/loyalty' && loyaltyLanguage === 'en' ? "Coffee advisor" : "مستشار القهوة"}</a><a href="https://cafe.bonwbondoq.com/ar" target="_blank" rel="noopener noreferrer">{path === '/loyalty' && loyaltyLanguage === 'en' ? 'Coffee house' : "الكوفي هاوس"}</a><a aria-current={loyalty ? 'page' : undefined} href="/loyalty">{path === '/loyalty' && loyaltyLanguage === 'en' ? 'Loyalty' : "الولاء"}</a></nav>
      {user && <Task>{(run,busy)=><button className="signOut" disabled={busy} onClick={() => run(async () => {await api('/logout','POST'); setUser(null);})}>{path === '/loyalty' && loyaltyLanguage === 'en' ? 'Sign out' : "تسجيل الخروج"}</button>}</Task>}
    </div></header>
    <main>{page}</main>
    <footer><div className="shell"><span>{path === '/loyalty' && loyaltyLanguage === 'en' ? "Bon & Bondoq" : "بن و بندق"}</span><span><a href="/share">{path === '/loyalty' && loyaltyLanguage === 'en' ? "Share website" : "مشاركة الموقع"}</a> · <a href="/staff">{path === '/loyalty' && loyaltyLanguage === 'en' ? "Staff dashboard" : "لوحة الموظفين"}</a></span></div></footer>
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
if ('serviceWorker' in navigator) window.addEventListener('load',() => {
  navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Service worker unavailable',error));
});

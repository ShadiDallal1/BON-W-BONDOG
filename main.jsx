import React, {useCallback,useEffect,useRef,useState} from 'react';
import LoyaltyPage,{HeaderNotifications} from './loyalty-page.jsx';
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
export const money = (amount,currency) => new Intl.NumberFormat(currentLanguage==='ar'?'ar-PS':'en',{style:'currency',currency,maximumFractionDigits:2}).format(amount);
export const date = value => new Date(value).toLocaleString(currentLanguage==='ar'?'ar-PS':'en');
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

Object.assign(words,{
'Bon & Bondoq · Coffee and Nuts':'بن وبندق · قهوة ومكسرات',
'Coffee, your way.':'قهوتك على مزاجك.',
'Answer a few questions and we’ll find the coffee you’ll love.':'جاوب كم سؤال، وبنساعدك تلاقي القهوة اللي بتحبها.',
'Discover the coffee house menu':'اكتشف قائمة الكوفي هاوس',
'Fresh coffee with latte art':'قهوة طازجة بفن اللاتيه',
'Menu':'القائمة',
'What would you like to drink today?':'شو نفسك تشرب اليوم؟',
'Browse coffee and nuts, then order from the shop.':'تصفّح القهوة والمكسرات واطلب من المحل.',
'See coffee and nuts':'شوف القهوة والمكسرات',
'Loyalty club':'نادي الولاء',
'Every visit earns you points.':'كل ما بتمرّ علينا، بتجمع نقاط.',
'Scan the QR on your receipt and collect points toward your next reward.':'امسح رمز QR على فاتورتك واجمع نقاط لمكافأتك الجاية.',
'See your rewards':'شوف مكافآتك',
'Discover Bon & Bondoq':'اكتشف عالم بن وبندق',
'Discover ready coffee boxes and Bon & Bondoq products, delivered to your home.':'اكتشف علب القهوة الجاهزة ومنتجات بن وبندق، واطلبها لتصل لباب بيتك.',
'Your coffee match':'قهوتك الأقرب لذوقك',
'Questions complete':'اكتملت الأسئلة',
'Thanks for sharing your preferences.':'شكراً إنك شاركتنا تفضيلاتك.',
'Why this coffee?':'ليش اخترناها إلك؟',
'This coffee matches your choices.':'هالقهوة بتناسب اختياراتك.',
'This is the closest available coffee for your answers.':'هاي أقرب قهوة متوفرة حسب إجاباتك.',
'Worth trying':'خيارات ثانية بتستاهل التجربة',
'Browse the menu and see available products.':'تصفّح القائمة وشوف المنتجات المتوفرة.',
'Change your answers':'غيّر إجاباتك',
'Coffee advisor':'مستشار القهوة',
'Let’s find a coffee that fits your taste.':'خلّينا نلاقي القهوة اللي بتناسب ذوقك.',
'Question {n} of {total}':'السؤال {n} من {total}',
'Back':'رجوع',
'Show me the best match':'ورّيني الأنسب',
'Next':'التالي',
'Product menu':'قائمة المنتجات',
'Browse our menu and order from the shop.':'تصفّح قائمتنا واطلب من المحل.',
'Menu category':'فئة القائمة',
'Temperature':'درجة الحرارة',
'All':'الكل',
'No products to show right now.':'ما في منتجات للعرض حالياً.',
'Choose an attribute':'اختار صفة',
'Staff sign in':'دخول الموظفين',
'Join the loyalty club':'انضم لنادي الولاء',
'Sign in to your loyalty account':'تسجيل الدخول لنادي الولاء',
'Create account':'إنشاء حساب',
'Name':'الاسم',
'Phone number':'رقم الهاتف',
'Password':'كلمة المرور',
'Sign in':'تسجيل الدخول',
'Create account and move points':'إنشاء الحساب ونقل النقاط',
'Sign in and move points':'تسجيل الدخول ونقل النقاط',
'Your loyalty account':'حساب الولاء',
'Your rewards':'مكافآتك',
'Points':'النقاط',
'Rewards':'المكافآت',
'Loyalty card':'بطاقة الولاء',
'Collect points':'اجمع نقاطك',
'Use the purchase QR from the shop to start.':'استخدم رمز QR الخاص بالشراء من المحل للبدء.',
'Congratulations! You collected {n} loyalty points.':'مبروك! جمعت {n} نقطة ولاء.',
'Your purchase QR is invalid.':'رمز QR للشراء غير صالح.',
'Confirm purchase and collect points':'تأكيد الشراء وجمع النقاط',
'Scan the QR code from the employee to begin.':'امسح رمز QR الذي أعطاك إياه الموظف للبدء.',
'Purchase code or link':'رمز الشراء أو رابطه',
'Continue':'متابعة',
'Welcome back':'أهلاً بعودتك',
'Share website':'مشاركة الموقع',
'Staff dashboard':'لوحة الموظفين',
'Sign out':'تسجيل الخروج',
'Coffee house':'الكوفي هاوس',
'Loyalty':'الولاء',
'Home':'الرئيسية',
'English':'English',
'العربية':'العربية'
});
Object.assign(words,{'Iced Coffee':'آيس كوفي','Iced Coffee Diet':'آيس كوفي دايت','Bon & Bondoq coffee':'قهوة بن وبندق','Cappuccino (Afoukh)':'كابتشينو (أفوخ)'});
let currentLanguage = 'ar';
const reverseWords = Object.fromEntries(Object.entries(words).map(([english,arabic]) => [arabic,english]));
export const ar = value => typeof value === 'string' ? (currentLanguage === 'en' ? (reverseWords[value] ?? value) : (words[value] ?? value)) : value;
function LocaleObserver({language}) {
  useEffect(() => {
    const translate = value => { const text=value.trim(); if(!text)return value; const result=language==='en'?(reverseWords[text]??text):(words[text]??text); return result===text?value:value.replace(text,result); };
    const walk = root => {
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let node;
      while((node=walker.nextNode())) { const parent=node.parentElement; if(!parent||parent.closest('.loyaltyPage,script,style,textarea,input,[data-no-translate]')) continue; const next=translate(node.nodeValue); if(next!==node.nodeValue) node.nodeValue=next; }
      if(root.nodeType===Node.ELEMENT_NODE) for(const element of [root,...root.querySelectorAll('*')]) { if(element.closest('.loyaltyPage,[data-no-translate]')) continue; for(const attr of ['aria-label','placeholder','title','alt']) if(element.hasAttribute(attr)){const value=element.getAttribute(attr),next=translate(value);if(next!==value)element.setAttribute(attr,next);} }
    };
    walk(document.body); const observer=new MutationObserver(records=>{for(const record of records){for(const node of record.addedNodes)if(node.nodeType===Node.ELEMENT_NODE)walk(node);else if(node.nodeType===Node.TEXT_NODE&&node.parentElement&&!node.parentElement.closest('.loyaltyPage,script,style,textarea,input,[data-no-translate]')){const next=translate(node.nodeValue);if(next!==node.nodeValue)node.nodeValue=next;}}});
    observer.observe(document.body,{subtree:true,childList:true,characterData:true}); return()=>observer.disconnect();
  },[language]);
  return null;
}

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
  useEffect(()=>{if(catalog&&location.hash==='#coffee-advisor')requestAnimationFrame(()=>document.getElementById('coffee-advisor')?.scrollIntoView({block:'start'}));},[catalog]);
  return <div className="homePage">
    <section className="hero homeHero">
      <div className="heroType">
        <p className="eyebrow">بن وبندق · قهوة ومكسرات</p>
        <h1>{currentLanguage==='en'?'Coffee, your way.':<>قهوتك،<br/>على <span className="heroAccent">مزاجك.</span></>}</h1>
        <p>جاوب كم سؤال، وبنساعدك تلاقي القهوة اللي بتحبها.</p>
        <div className="actions"><a className="button outline" href="https://cafe.bonwbondoq.com/ar" target="_blank" rel="noopener noreferrer">اكتشف قائمة الكوفي هاوس</a></div>
      </div>
      <div className="heroPhoto" role="img" aria-label="قهوة طازجة بفن اللاتيه"/>
    </section>
    {catalog && <div className="homeAdvisor" id="coffee-advisor"><Quiz catalog={catalog}/></div>}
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
    return <section className="wrap quizResults">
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

function Auth({staff=false,onUser,onRequestAuth}) {
  return <section className="wrap narrow accountGate"><Intro title={staff?'دخول الموظفين':'سجّل الدخول إلى حسابك'}/><div className="panel"><p>{staff?'استخدم بيانات دخول الموظفين للمتابعة.':'سجّل الدخول أو أنشئ حساباً للمتابعة.'}</p><div className="accountGateActions"><button type="button" onClick={()=>onRequestAuth(staff?'staff':'login')}>تسجيل الدخول</button>{!staff&&<button type="button" className="outline" onClick={()=>onRequestAuth('register')}>إنشاء حساب جديد</button>}</div></div></section>;
}

function AccountModal({open,initialMode,staff=false,language,onClose,onUser,onSuccess}) {
  const [mode,setMode]=useState(initialMode||'login');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [fieldErrors,setFieldErrors]=useState({});
  const firstField=useRef(null);
  const dialogRef=useRef(null);
  const isEnglish=language==='en';
  useEffect(()=>{if(open){setMode(initialMode||'login');setError('');setFieldErrors({});}},[open,initialMode]);
  useEffect(()=>{
    if(!open)return;
    const previousOverflow=document.body.style.overflow;
    const previousFocus=document.activeElement;
    document.body.style.overflow='hidden';
    firstField.current?.focus();
    const onKeyDown=event=>{
      if(event.key==='Escape'){onClose();return;}
      if(event.key==='Tab'){
        const focusable=[...dialogRef.current.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
        const first=focusable[0],last=focusable[focusable.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
        else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
      }
    };
    window.addEventListener('keydown',onKeyDown);
    return()=>{document.body.style.overflow=previousOverflow;window.removeEventListener('keydown',onKeyDown);if(previousFocus?.isConnected)previousFocus.focus();};
  },[open,onClose]);
  if(!open)return null;
  async function submit(event){
    event.preventDefault();setError('');
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    const nextErrors={};
    const phone=(fields.phone||'').replace(/[ ()-]/g,'');
    if(!/^\+?\d{7,15}$/.test(phone))nextErrors.phone=isEnglish?'Enter a valid phone number (7–15 digits).':'أدخل رقم هاتف صحيحاً من ٧ إلى ١٥ رقماً.';
    if(mode==='register'&&!String(fields.name||'').trim())nextErrors.name=isEnglish?'Enter your name.':'أدخل اسمك.';
    if(mode==='register'&&String(fields.name||'').trim().length>80)nextErrors.name=isEnglish?'Name must be 80 characters or fewer.':'يجب ألا يتجاوز الاسم ٨٠ حرفاً.';
    if(!fields.password||(mode==='register'&&fields.password.length<8))nextErrors.password=mode==='register'?(isEnglish?'Password must be at least 8 characters.':'يجب أن تتكون كلمة المرور من ٨ أحرف على الأقل.'):(isEnglish?'Enter your password.':'أدخل كلمة المرور.');
    if(fields.password&&fields.password.length>128)nextErrors.password=isEnglish?'Password must be 128 characters or fewer.':'يجب ألا تتجاوز كلمة المرور ١٢٨ حرفاً.';
    if(mode==='register'&&fields.password!==fields.confirmPassword)nextErrors.confirmPassword=isEnglish?'Passwords do not match.':'كلمتا المرور غير متطابقتين.';
    setFieldErrors(nextErrors);if(Object.keys(nextErrors).length)return;
    setLoading(true);
    try{
      const account=await api(mode==='register'&&!staff?'/register':'/login','POST',{name:fields.name?.trim(),phone:fields.phone.trim(),password:fields.password,...(staff?{staff:true}:{})});
      onUser(account);onClose();onSuccess(mode);
    }catch(failure){
      const message=failure.message||(isEnglish?'Could not complete your request.':'تعذر إكمال الطلب.');
      if(/phone number already has an account|رقم الهاتف هذا مسجّل/i.test(message))setFieldErrors({phone:message});
      else setError(message);
    }
    finally{setLoading(false);}
  }
  return <div className="accountModalBackdrop" onMouseDown={event=>{if(event.target===event.currentTarget&&!loading)onClose();}}>
    <section ref={dialogRef} className="accountModal" role="dialog" aria-modal="true" aria-labelledby="account-modal-title" dir={isEnglish?'ltr':'rtl'}>
      <button type="button" className="accountModalClose" aria-label={isEnglish?'Close':'إغلاق'} onClick={onClose} disabled={loading}>×</button>
      <p className="accountModalEyebrow">{staff?(isEnglish?'Staff access':'دخول الموظفين'):(isEnglish?'Bon & Bondoq account':'حساب بن وبندق')}</p>
      <h2 id="account-modal-title">{mode==='register'?(isEnglish?'Create your account':'إنشاء حساب جديد'):(isEnglish?'Sign in':'تسجيل الدخول')}</h2>
      {!staff&&<div className="accountModalTabs" role="tablist" aria-label={isEnglish?'Account access':'خيارات الحساب'}>
        <button type="button" role="tab" aria-selected={mode==='register'} className={mode==='register'?'is-active':''} disabled={loading} onClick={()=>{setMode('register');setError('');setFieldErrors({});}}>{isEnglish?'Sign up':'إنشاء حساب'}</button>
        <button type="button" role="tab" aria-selected={mode==='login'} className={mode==='login'?'is-active':''} disabled={loading} onClick={()=>{setMode('login');setError('');setFieldErrors({});}}>{isEnglish?'Login':'تسجيل الدخول'}</button>
      </div>}
      <form className="accountModalForm" onSubmit={submit} noValidate>
        {mode==='register'&&<label>{isEnglish?'Name':'الاسم'}<input ref={firstField} name="name" autoComplete="name" maxLength={80} aria-invalid={!!fieldErrors.name} aria-describedby={fieldErrors.name?'account-name-error':undefined}/>{fieldErrors.name&&<small id="account-name-error" className="accountFieldError">{fieldErrors.name}</small>}</label>}
        <label>{isEnglish?'Phone number':'رقم الهاتف'}<input ref={mode==='login'?firstField:undefined} name="phone" type="tel" autoComplete="tel" inputMode="tel" maxLength={22} aria-invalid={!!fieldErrors.phone} aria-describedby={fieldErrors.phone?'account-phone-error':undefined}/>{fieldErrors.phone&&<small id="account-phone-error" className="accountFieldError">{fieldErrors.phone}</small>}</label>
        <label>{isEnglish?'Password':'كلمة المرور'}<input name="password" type="password" autoComplete={mode==='register'?'new-password':'current-password'} minLength={mode==='register'?8:undefined} maxLength={128} aria-invalid={!!fieldErrors.password} aria-describedby={fieldErrors.password?'account-password-error':undefined}/>{fieldErrors.password&&<small id="account-password-error" className="accountFieldError">{fieldErrors.password}</small>}</label>
        {mode==='register'&&<label>{isEnglish?'Confirm password':'تأكيد كلمة المرور'}<input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} maxLength={128} aria-invalid={!!fieldErrors.confirmPassword} aria-describedby={fieldErrors.confirmPassword?'account-confirm-password-error':undefined}/>{fieldErrors.confirmPassword&&<small id="account-confirm-password-error" className="accountFieldError">{fieldErrors.confirmPassword}</small>}</label>}
        {error&&<p className="accountFormError" role="alert">{error}</p>}
        <button className="accountModalSubmit" type="submit" disabled={loading}>{loading?(isEnglish?'Please wait…':'جارٍ تنفيذ الطلب…'):mode==='register'?(isEnglish?'Create account':'إنشاء الحساب'):(isEnglish?'Sign in':'تسجيل الدخول')}</button>
      </form>
    </section>
  </div>;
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
  return <Staff catalog={data} refresh={async () => setData(await api('/catalog'))} user={user}/>;
}

function LegacyAdvisorRedirect(){useEffect(()=>{location.replace('/#coffee-advisor');},[]);return null;}

function App() {
  const path = location.pathname.replace(/\/+$/,'') || '/';
  const [language,setLanguage] = useState(() => {try{return localStorage.getItem('bondog-language')==='en'?'en':'ar';}catch{return 'ar';}});
  const [accountModal,setAccountModal]=useState({open:false,mode:'login'});
  const [accountNotice,setAccountNotice]=useState('');
  const openAccountModal=useCallback(mode=>setAccountModal({open:true,mode:mode==='register'?'register':'login',staff:mode==='staff'}),[]);
  const closeAccountModal=useCallback(()=>setAccountModal(value=>({...value,open:false})),[]);
  currentLanguage=language;
  useEffect(()=>{try{localStorage.setItem('bondog-language',language);}catch{}document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';},[language]);
  useEffect(()=>{if(path!=='/loyalty'||!['#loyalty-auth','#loyalty-register'].includes(location.hash))return;setAccountModal({open:true,mode:location.hash==='#loyalty-register'?'register':'login'});history.replaceState(null,'',location.pathname+location.search);},[path]);
  useEffect(()=>{if(!accountNotice)return;const timer=setTimeout(()=>setAccountNotice(''),5000);return()=>clearTimeout(timer);},[accountNotice]);
  const {data:user,error,setData:setUser} = useLoad('/session');
  const admin = path === '/staff';
  const loyalty = ['/loyalty','/rewards','/claim','/membership'].includes(path);
  let page;
  if(path==='/quiz') page=<LegacyAdvisorRedirect/>;
  else if(path==='/loyalty') page=<LoyaltyPage user={user} onUser={setUser} onRequestAuth={openAccountModal} language={language}/>;
  else if(path==='/') page=<Home/>;
  else if(path==='/share') page=<WebsiteShare/>;
  else if(path==='/menu') page=<CatalogPage path={path}/>;
  else if(loyalty||admin){
    if(user===undefined&&!error) page=<div className="wrap"><Notice>جارٍ التحميل…</Notice></div>;
    else if(error) page=<div className="wrap"><Notice>{error}</Notice></div>;
    else if(user?.role!==(admin?'staff':'customer')) page=<Auth staff={admin} onUser={setUser} onRequestAuth={openAccountModal}/>;
    else if(admin) page=<CatalogPage path={path} user={user}/>;
    else if(path==='/claim') page=<Claim/>;
    else if(path==='/membership') page=<MembershipCard/>;
    else page=<Loyalty rewardsOnly={path==='/rewards'}/>;
  }else page=<section className="wrap"><Intro title="الصفحة غير متوفرة"/><a href="/">العودة للرئيسية</a></section>;
  const toggleLanguage=()=>setLanguage(value=>value==='ar'?'en':'ar');
  return <>
    <LocaleObserver language={language}/>
    <header className={'top '+(language==='en'?'lang-en':'lang-ar')}><div className="shell">
      <a className="brand" href="/" aria-label={language==='en'?'Bon & Bondoq home':'بن وبندق — الصفحة الرئيسية'}><img className="brandLogo" src="/brand-profile.jpg" alt={language==='en'?'Bon & Bondoq logo':'شعار بن وبندق'}/></a>
      <nav aria-label={language==='en'?'Main navigation':'القائمة الرئيسية'}>
        <a href="/#coffee-advisor">{language==='en'?'Coffee advisor':'مستشار القهوة'}</a>
        <a href="https://cafe.bonwbondoq.com/ar" target="_blank" rel="noopener noreferrer">{language==='en'?'Coffee house':'الكوفي هاوس'}</a>
        <a href="/loyalty">{language==='en'?'Loyalty club':'نادي الولاء'}</a>
      </nav>
      <div className="headerActions">
        <button type="button" className="languageToggle" onClick={toggleLanguage} aria-label={language==='en'?'Switch to Arabic':'تغيير اللغة إلى الإنجليزية'}>{language==='en'?'عربي':'EN'}</button>
        <HeaderNotifications user={user} language={language} onRequestAuth={openAccountModal}/>
        {user&&<Task>{(run,busy)=><button className="signOut" disabled={busy} onClick={()=>run(async()=>{await api('/logout','POST');setUser(null);})}>{language==='en'?'Sign out':'تسجيل الخروج'}</button>}</Task>}
      </div>
    </div></header>
    {accountNotice&&<div className="accountSuccessToast" role="status">{accountNotice}</div>}
    <main>{page}</main>
    <footer><div className="shell"><span>{language==='en'?'Bon & Bondoq':'بن وبندق'}</span><span><a href="/share">{language==='en'?'Share website':'مشاركة الموقع'}</a> · <a href="/staff">{language==='en'?'Staff dashboard':'لوحة الموظفين'}</a></span></div></footer>
    <AccountModal open={accountModal.open} initialMode={accountModal.mode} staff={accountModal.staff} language={language} onClose={closeAccountModal} onUser={setUser} onSuccess={mode=>setAccountNotice(accountModal.staff?(language==='en'?'Staff signed in successfully.':'تم تسجيل دخول الموظف بنجاح.'):(mode==='register'?(language==='en'?'Account created and signed in successfully.':'تم إنشاء الحساب وتسجيل الدخول بنجاح.'):(language==='en'?'Signed in successfully.':'تم تسجيل الدخول بنجاح.')))} />
  </>;
}

createRoot(document.getElementById('root')).render(<App/>);
if ('serviceWorker' in navigator) window.addEventListener('load',() => {
  navigator.serviceWorker.register('/sw.js').catch(error => console.warn('Service worker unavailable',error));
});

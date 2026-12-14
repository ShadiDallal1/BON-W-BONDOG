import React,{useState} from 'react';
import {StaffMembership} from './membership-ui.jsx';
import {api,ar,date,History,Intro,money,Notice,Task,useLoad} from './main.jsx';
const questionText = {'How strong do you like your coffee?':'كيف بتحب قهوتك؟','How sweet do you prefer your coffee?':'بتحبها حلوة قديش؟','Do you prefer coffee with milk?':'بتفضّل قهوتك مع حليب؟','What temperature do you prefer?':'بتحبها ساخنة ولا مثلجة؟','Which flavor profile do you prefer?':'أي نكهة بتحب؟','How intense do you like the coffee taste?':'بتفضّل طعم القهوة قوي ولا خفيف؟','Do you prefer creamy or light drinks?':'بتحب المشروبات كريمية ولا خفيفة؟'};
const fromArabic = value => ({'قهوة':'Coffee','مكسرات':'Nuts','الكل':'All','ساخنة':'Hot','مثلجة':'Iced','كلاهما':'Both','خفيفة':'Light','متوسطة':'Medium','قوية':'Strong','من دون حلاوة':'Not sweet','حلاوتها خفيفة':'Slightly sweet','حلاوتها متوسطة':'Medium sweet','حلوة جداً':'Very sweet','مع الحليب':'With milk','من دون حليب':'Without milk','ما بيفرق':'Either is fine','شوكولاتة':'Chocolate','كراميل':'Caramel','بنكهة المكسرات':'Nutty','بنكهة الفواكه':'Fruity','نكهة القهوة الأصيلة':'Classic coffee flavor','خفيف':'Mild','متوازن':'Balanced','كريمي':'Creamy','ما عندي تفضيل':'No preference'})[value] ?? value;

const blank = {id:0,name:'',description:'',category:'Coffee',price:'',image:'',notes:'',sizes:'',attributes:{}};
const readImage = file => new Promise((resolve,reject) => {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2000000) return reject(new Error('اختار صورة JPEG أو PNG أو WebP بحجم أقل من ٢ ميغابايت.'));
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('تعذّرت قراءة الصورة.'));
  reader.readAsDataURL(file);
});

function Products({catalog,refresh}) {
  const [product,setProduct] = useState(null);
  const field = (name,value) => setProduct({...product,[name]:value});
  const attrs = (key,value) => field('attributes',{...product.attributes,[key]:value});
  return <section className="adminGrid">
    <div className="panel"><h2>المنتجات</h2>
      <button onClick={() => setProduct({...blank})}>إضافة منتج</button>
      <History rows={catalog.products} render={p => <><span>{ar(p.name)} · {ar(p.category)}</span><button className="outline" onClick={() => setProduct({...p,name:ar(p.name),description:ar(p.description),sizes:ar(p.sizes),notes:ar(p.notes)})}>تعديل</button></>}/>
    </div>
    {product && <div className="panel">
      <h2>{product.id ? 'تعديل المنتج' : 'إضافة منتج'}</h2>
      <Task>{(run,busy) => <form key={product.id} onSubmit={e => {
        e.preventDefault();
        run(async () => {
          await api('/staff/product/'+product.id,'PUT',{...product,price:Number(product.price)});
          await refresh();
          setProduct(null);
          return 'تم حفظ المنتج.';
        });
      }}>
        <label>الفئة<select value={product.category} onChange={e=>field('category',e.target.value)}><option value="Coffee">قهوة</option><option value="Nuts">مكسرات</option></select></label>
        <label>الاسم<input required value={product.name} onChange={e=>field('name',e.target.value)}/></label>
        <label>الوصف<textarea required value={product.description} onChange={e=>field('description',e.target.value)}/></label>
        <label>السعر <input required type="number" min=".01" step=".01" value={product.price} onChange={e=>field('price',e.target.value)}/></label>
        <label>الأحجام أو الكميات<input value={product.sizes} onChange={e=>field('sizes',e.target.value)}/></label>
        <label>المكونات أو الملاحظات<input value={product.notes} onChange={e=>field('notes',e.target.value)}/></label>
        <label>رابط الصورة<input value={product.image.startsWith('data:') ? '' : product.image} onChange={e=>field('image',e.target.value)}/></label>
        <label>رفع صورة<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
          const file = e.target.files[0];
          if (file) run(async () => {
            const image = await readImage(file);
            setProduct(previous => previous ? {...previous,image} : previous);
            return 'تم اختيار الصورة. احفظ المنتج لتطبيق التغيير.';
          });
        }}/></label>
        {product.image && <img className="thumb" alt="معاينة المنتج" src={product.image}/>}
        {product.category === 'Coffee' && catalog.questions.map(q => {
          const options = q.options.filter(option => option !== q.neutral);
          return q.key === 'temperature' ?
            <fieldset key={q.key}><legend>{questionText[q.label] ?? q.label}</legend>{options.map(option => {
              const values = product.attributes[q.key] ?? [];
              return <label className="inline" key={option}><input type="checkbox" checked={values.includes(option)} onChange={e=>attrs(q.key,e.target.checked ? [...values,option] : values.filter(v=>v!==option))}/>{ar(option)}</label>;
            })}</fieldset> :
            <label key={q.key}>{questionText[q.label] ?? q.label}<select required value={product.attributes[q.key] ?? ''} onChange={e=>attrs(q.key,e.target.value)}><option value="">اختار صفة</option>{options.map(option=><option key={option} value={option}>{ar(option)}</option>)}</select></label>;
        })}
        <div className="actions"><button disabled={busy}>حفظ المنتج</button><button className="outline" type="button" onClick={()=>setProduct(null)}>إلغاء</button>
        {!!product.id && <button type="button" className="danger" disabled={busy} onClick={() => {
          if (confirm('حذف '+product.name+' من القائمة؟')) run(async () => {
            await api('/staff/product/'+product.id,'DELETE');
            await refresh();
            setProduct(null);
          });
        }}>حذف المنتج</button>}</div>
      </form>}</Task>
    </div>}
  </section>;
}

function Questions({catalog,refresh}) {
  const [questions,setQuestions] = useState(catalog.questions.map(q=>({...q,label:questionText[q.label] ?? q.label,neutral:ar(q.neutral),optionsText:q.options.map(ar).join('\n')})));
  function update(index,field,value) {
    setQuestions(previous => previous.map((q,i) => i === index ? {...q,[field]:value} : q));
  }
  return <div className="panel"><h2>الاستبيان</h2><p>ترتبط الإجابات مباشرة بصفات المنتجات. لتغيير إجابة مستخدمة، أضف البديلة أولاً، وعدّل المنتجات المرتبطة، ثم احذف الإجابة القديمة.</p>
    <Task>{(run,busy) => <form onSubmit={e => {
      e.preventDefault();
      run(async () => {
        await api('/staff/questions','PUT',{questions:questions.map(q=>({...q,options:q.optionsText.split('\n').map(v=>fromArabic(v.trim())).filter(Boolean),neutral:fromArabic(q.neutral)}))});
        await refresh();
        return 'تم حفظ الاستبيان.';
      });
    }}>
      {questions.map((q,index)=><fieldset key={q.key}><legend>{({'strength':'قوة القهوة','sweetness':'حلاوة القهوة','milk':'إضافة الحليب','temperature':'درجة الحرارة','flavor':'النكهة','intensity':'حدة الطعم','body':'قوام المشروب'})[q.key] ?? q.key}</legend>
        <label>السؤال<input required value={q.label} onChange={e=>update(index,'label',e.target.value)}/></label>
        <label>الإجابات (إجابة في كل سطر)<textarea rows={4} required value={q.optionsText} onChange={e=>update(index,'optionsText',e.target.value)}/></label>
        <label>الإجابة المحايدة (اختيارية)<input value={ar(q.neutral)} onChange={e=>update(index,'neutral',fromArabic(e.target.value))}/></label>
        <label>وزن المطابقة<input required type="number" min="1" max="10" value={q.weight} onChange={e=>update(index,'weight',Number(e.target.value))}/></label>
      </fieldset>)}
      <button disabled={busy}>حفظ الاستبيان</button>
    </form>}</Task>
  </div>;
}

function Rules({rules,refresh}) {
  const labels = {spend:'المبلغ المطلوب للحصول على نقطة',threshold:'النقاط المطلوبة للمكافأة',discount:'نسبة الخصم',expiryMinutes:'مدة صلاحية رمز الشراء بالدقائق',currency:'رمز العملة'};
  return <div className="panel"><h2>إعدادات الولاء</h2>
    <Task>{(run,busy) => <form onSubmit={event => {
      event.preventDefault();
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const values = Object.fromEntries(Object.entries(fields).map(([key,value]) => [key,key === 'currency' ? value.trim().toUpperCase() : Number(value)]));
      run(async () => {await api('/staff/rules','PUT',values); await refresh(); return 'تم حفظ إعدادات الولاء.';});
    }}>
      {Object.entries(labels).map(([key,label])=><label key={key}>{label}<input name={key} defaultValue={rules[key]} required type={key === 'currency' ? 'text' : 'number'} min="1" maxLength={key === 'currency' ? 3 : undefined}/></label>)}
      <button disabled={busy}>حفظ الإعدادات</button>
    </form>}</Task>
  </div>;
}
function Purchases({rules,target,clearTarget}) {
  const {data,error,setData} = useLoad('/staff/overview');
  const membership = useLoad('/staff/membership');
  const [qr,setQr] = useState(null);
  const [homeQr,setHomeQr] = useState(null);
  const update = async () => setData(await api('/staff/overview'));
  return <section className="adminGrid">
    <div className="panel"><h2>رمز QR للشراء</h2><p>أنشئ الرمز بعد تأكيد الدفع في المحل.</p>
      <Task>{(run,busy) => <form onSubmit={e => {
        e.preventDefault();
        const values = new FormData(e.currentTarget);
        const amount = Number(values.get('amount'));
        const stamp = values.has('stamp');
        run(async () => {
          setQr(null);
          setQr(await api('/staff/purchases','POST',{amount,stamp,member:target?.code}));
          clearTarget();
          await update();
        });
      }}>
        <label>المبلغ المدفوع ({rules.currency})<input name="amount" required type="number" min=".01" step=".01"/></label>
        {target && <p>العضوية: {target.name} <button className="outline" type="button" disabled={busy} onClick={clearTarget}>إلغاء الربط</button></p>}
        {membership.data?.rules.label && <label className="stamp-eligibility"><input name="stamp" type="checkbox"/> شراء مؤهّل لختم الولاء</label>}
        <button disabled={busy}>إنشاء رمز QR للشراء</button>
      </form>}</Task>
      {qr && <div className="qr"><img src={qr.image} alt="رمز QR لمرة واحدة للشراء"/><a href={qr.url}>فتح صفحة استلام النقاط</a><p>{qr.points} نقطة · تنتهي صلاحيته {date(qr.expires)}</p></div>}
      <hr/>
      <h2>رمز QR لمدخل المحل</h2>
      <Task>{(run,busy)=><button className="outline" disabled={busy} onClick={()=>run(async()=>setHomeQr(await api('/staff/home-qr')))}>إظهار رمز الصفحة الرئيسية</button>}</Task>
      {homeQr && <div className="qr"><img src={homeQr.image} alt="رمز QR للصفحة الرئيسية للمحل"/><a download="bondog-home-qr.png" href={homeQr.image}>تنزيل رمز الصفحة الرئيسية</a></div>}
    </div>
    <div className="panel"><h2>سجل المشتريات</h2>
      <Task>{(run,busy)=><button className="outline" disabled={busy} onClick={()=>run(update)}>تحديث الحالة</button>}</Task>
      {data ? <History rows={data.purchases} render={p=><><strong>#{p.id}</strong><span>{money(p.amount/100,rules.currency)} · {p.points} نقطة · {ar(p.status)}</span><small>{date(p.created)}</small></>}/> : <Notice>{error || 'جارٍ تحميل المشتريات…'}</Notice>}
    </div>
  </section>;
}
function Customers() {
  const {data,error,setData} = useLoad('/staff/overview');
  const [selected,setSelected] = useState(null);
  return <section className="adminGrid">
    <div className="panel"><h2>حسابات الزبائن</h2>
      {data ? <Task>{(run,busy)=><History rows={data.customers} render={c=><><span>{c.name} · <bdi>{c.phone}</bdi> · {c.points} نقطة</span><button className="outline" disabled={busy} onClick={()=>run(async()=>setSelected(await api('/staff/customer/'+c.id)))}>عرض</button></>}/>}</Task> : <Notice>{error || 'جارٍ تحميل الزبائن…'}</Notice>}
    </div>
    <div className="panel"><h2>التحقق من المكافأة واستبدالها</h2><p>تأكد من رمز مكافأة الزبون قبل تطبيق الخصم في المحل.</p>
      <Task>{(run,busy)=><form onSubmit={e=>{
        e.preventDefault();
        const id = new FormData(e.currentTarget).get('code').trim();
        if (!selected?.reward || id !== selected.reward.id) return run(()=>{throw new Error('اختار الزبون وأدخل رمز المكافأة الفعّال.');});
        if (confirm('استبدال خصم '+selected.reward.discount+'٪ للزبون '+selected.account.name+'؟')) run(async()=>{
          setSelected(await api('/staff/redeem','POST',{id}));
          setData(await api('/staff/overview'));
          return 'تم استبدال المكافأة.';
        });
      }}>
        {selected && <p>{selected.account.name} · {selected.account.points} نقطة · {selected.reward ? 'مكافأة بخصم '+selected.reward.discount+'٪ متاحة' : 'ما في مكافأة فعّالة حالياً'}</p>}
        <label>رمز مكافأة الزبون<input name="code" required autoComplete="off"/></label>
        <button disabled={busy || !selected?.reward}>استبدال المكافأة</button>
      </form>}</Task>
      {selected && <><h3>حركة النقاط</h3><History rows={selected.transactions} render={t=><><span>{t.points} نقطة</span><small>{date(t.created)}</small></>}/><h3>المكافآت المستبدلة</h3><History rows={selected.redeemed} render={r=><><span>خصم {r.discount}٪</span><small>{date(r.redeemed)}</small></>}/></>}
    </div>
  </section>;
}

export function Staff({catalog,refresh,user}) {
  const tabs = ['رمز الشراء','المنتجات','الاستبيان','الزبائن والمكافآت','إعدادات الولاء','العضويات والأختام'];
  const [tab,setTab] = useState(tabs[0]);
  const [target,setTarget] = useState(null);
  return <section className="wrap">
    <Intro title="لوحة الموظفين">تم تسجيل الدخول باسم {user.name}.</Intro>
    <div className="tabs staffTabs" aria-label="أقسام الموظفين">{tabs.map(name=><button key={name} aria-pressed={tab===name} className={tab===name?'selected':'outline'} onClick={()=>setTab(name)}>{name}</button>)}</div>
    {tab === tabs[0] && <Purchases rules={catalog.rules} target={target} clearTarget={() => setTarget(null)}/>}
    {tab === tabs[1] && <Products catalog={catalog} refresh={refresh}/>}
    {tab === tabs[2] && <Questions catalog={catalog} refresh={refresh}/>}
    {tab === tabs[3] && <Customers/>}
    {tab === tabs[4] && <Rules rules={catalog.rules} refresh={refresh}/>}
    {tab === tabs[5] && <StaffMembership onPurchase={member => {setTarget(member);setTab(tabs[0]);}}/>}
  </section>;
}

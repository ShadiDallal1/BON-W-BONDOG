import React,{useState} from 'react';
import {api,date,History,Intro,money,Notice,Task,useLoad} from './main.jsx';

const blank = {id:0,name:'',description:'',category:'Coffee',price:'',image:'',notes:'',sizes:'',attributes:{}};
const readImage = file => new Promise((resolve,reject) => {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 2000000) return reject(new Error('Choose a JPEG, PNG or WebP under 2 MB.'));
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = () => reject(new Error('Could not read the image.'));
  reader.readAsDataURL(file);
});

function Products({catalog,refresh}) {
  const [product,setProduct] = useState(null);
  const field = (name,value) => setProduct({...product,[name]:value});
  const attrs = (key,value) => field('attributes',{...product.attributes,[key]:value});
  return <section className="adminGrid">
    <div className="panel"><h2>Products</h2>
      <button onClick={() => setProduct({...blank})}>Add Product</button>
      <History rows={catalog.products} render={p => <><span>{p.name} · {p.category}</span><button className="outline" onClick={() => setProduct({...p})}>Edit</button></>}/>
    </div>
    {product && <div className="panel">
      <h2>{product.id ? 'Edit Product' : 'Add Product'}</h2>
      <Task>{(run,busy) => <form key={product.id} onSubmit={e => {
        e.preventDefault();
        run(async () => {
          await api('/staff/product/'+product.id,'PUT',{...product,price:Number(product.price)});
          await refresh();
          setProduct(null);
          return 'Product saved.';
        });
      }}>
        <label>Category<select value={product.category} onChange={e=>field('category',e.target.value)}><option>Coffee</option><option>Nuts</option></select></label>
        <label>Name<input required value={product.name} onChange={e=>field('name',e.target.value)}/></label>
        <label>Description<textarea required value={product.description} onChange={e=>field('description',e.target.value)}/></label>
        <label>Price <input required type="number" min=".01" step=".01" value={product.price} onChange={e=>field('price',e.target.value)}/></label>
        <label>Sizes or quantities<input value={product.sizes} onChange={e=>field('sizes',e.target.value)}/></label>
        <label>Ingredients or notes<input value={product.notes} onChange={e=>field('notes',e.target.value)}/></label>
        <label>Image URL<input value={product.image.startsWith('data:') ? '' : product.image} onChange={e=>field('image',e.target.value)}/></label>
        <label>Upload image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
          const file = e.target.files[0];
          if (file) run(async () => {
            const image = await readImage(file);
            setProduct(previous => previous ? {...previous,image} : previous);
            return 'Image selected. Save the product to apply it.';
          });
        }}/></label>
        {product.image && <img className="thumb" alt="Product preview" src={product.image}/>}
        {product.category === 'Coffee' && catalog.questions.map(q => {
          const options = q.options.filter(option => option !== q.neutral);
          return q.key === 'temperature' ?
            <fieldset key={q.key}><legend>{q.label}</legend>{options.map(option => {
              const values = product.attributes[q.key] ?? [];
              return <label className="inline" key={option}><input type="checkbox" checked={values.includes(option)} onChange={e=>attrs(q.key,e.target.checked ? [...values,option] : values.filter(v=>v!==option))}/>{option}</label>;
            })}</fieldset> :
            <label key={q.key}>{q.label}<select required value={product.attributes[q.key] ?? ''} onChange={e=>attrs(q.key,e.target.value)}><option value="">Choose a characteristic</option>{options.map(option=><option key={option}>{option}</option>)}</select></label>;
        })}
        <div className="actions"><button disabled={busy}>Save Product</button><button className="outline" type="button" onClick={()=>setProduct(null)}>Cancel</button>
        {!!product.id && <button type="button" className="danger" disabled={busy} onClick={() => {
          if (confirm('Delete '+product.name+' from the menu?')) run(async () => {
            await api('/staff/product/'+product.id,'DELETE');
            await refresh();
            setProduct(null);
          });
        }}>Delete Product</button>}</div>
      </form>}</Task>
    </div>}
  </section>;
}

function Questions({catalog,refresh}) {
  const [questions,setQuestions] = useState(catalog.questions.map(q=>({...q,optionsText:q.options.join('\n')})));
  function update(index,field,value) {
    setQuestions(previous => previous.map((q,i) => i === index ? {...q,[field]:value} : q));
  }
  return <div className="panel"><h2>Questionnaire</h2><p>Answers connect directly to product characteristics. To replace an answer in use, add the replacement, edit affected products, then remove the old answer.</p>
    <Task>{(run,busy) => <form onSubmit={e => {
      e.preventDefault();
      run(async () => {
        await api('/staff/questions','PUT',{questions:questions.map(q=>({...q,options:q.optionsText.split('\n').map(v=>v.trim()).filter(Boolean)}))});
        await refresh();
        return 'Questionnaire saved.';
      });
    }}>
      {questions.map((q,index)=><fieldset key={q.key}><legend>{q.key}</legend>
        <label>Question<input required value={q.label} onChange={e=>update(index,'label',e.target.value)}/></label>
        <label>Answers (one per line)<textarea rows={4} required value={q.optionsText} onChange={e=>update(index,'optionsText',e.target.value)}/></label>
        <label>Neutral answer (optional)<input value={q.neutral} onChange={e=>update(index,'neutral',e.target.value)}/></label>
        <label>Match weight<input required type="number" min="1" max="10" value={q.weight} onChange={e=>update(index,'weight',Number(e.target.value))}/></label>
      </fieldset>)}
      <button disabled={busy}>Save Questionnaire</button>
    </form>}</Task>
  </div>;
}

function Rules({rules,refresh}) {
  const labels = {spend:'Spend needed for one point',threshold:'Points needed for a reward',discount:'Discount percent',expiryMinutes:'Purchase QR lifetime in minutes',currency:'Currency code'};
  return <div className="panel"><h2>Loyalty Rules</h2>
    <Task>{(run,busy) => <form onSubmit={event => {
      event.preventDefault();
      const fields = Object.fromEntries(new FormData(event.currentTarget));
      const values = Object.fromEntries(Object.entries(fields).map(([key,value]) => [key,key === 'currency' ? value.trim().toUpperCase() : Number(value)]));
      run(async () => {await api('/staff/rules','PUT',values); await refresh(); return 'Loyalty rules saved.';});
    }}>
      {Object.entries(labels).map(([key,label])=><label key={key}>{label}<input name={key} defaultValue={rules[key]} required type={key === 'currency' ? 'text' : 'number'} min="1" maxLength={key === 'currency' ? 3 : undefined}/></label>)}
      <button disabled={busy}>Save Rules</button>
    </form>}</Task>
  </div>;
}
function Purchases({rules}) {
  const {data,error,setData} = useLoad('/staff/overview');
  const [qr,setQr] = useState(null);
  const [homeQr,setHomeQr] = useState(null);
  const update = async () => setData(await api('/staff/overview'));
  return <section className="adminGrid">
    <div className="panel"><h2>Purchase QR</h2><p>Generate after confirming an in-store payment.</p>
      <Task>{(run,busy) => <form onSubmit={e => {
        e.preventDefault();
        const amount = Number(new FormData(e.currentTarget).get('amount'));
        run(async () => {
          setQr(null);
          setQr(await api('/staff/purchases','POST',{amount}));
          await update();
        });
      }}>
        <label>Amount paid ({rules.currency})<input name="amount" required type="number" min=".01" step=".01"/></label>
        <button disabled={busy}>Generate Purchase QR</button>
      </form>}</Task>
      {qr && <div className="qr"><img src={qr.image} alt="One-time purchase QR"/><a href={qr.url}>Open claim page</a><p>{qr.points} points · Expires {date(qr.expires)}</p></div>}
      <hr/>
      <h2>Shop Entrance QR</h2>
      <Task>{(run,busy)=><button className="outline" disabled={busy} onClick={()=>run(async()=>setHomeQr(await api('/staff/home-qr')))}>Show Home QR</button>}</Task>
      {homeQr && <div className="qr"><img src={homeQr.image} alt="QR to the shop home page"/><a download="bondog-home-qr.png" href={homeQr.image}>Download Home QR</a></div>}
    </div>
    <div className="panel"><h2>Purchase Activity</h2>
      <Task>{(run,busy)=><button className="outline" disabled={busy} onClick={()=>run(update)}>Refresh Status</button>}</Task>
      {data ? <History rows={data.purchases} render={p=><><strong>#{p.id}</strong><span>{money(p.amount/100,rules.currency)} · {p.points} pts · {p.status}</span><small>{date(p.created)}</small></>}/> : <Notice>{error || 'Loading purchases…'}</Notice>}
    </div>
  </section>;
}
function Customers() {
  const {data,error,setData} = useLoad('/staff/overview');
  const [selected,setSelected] = useState(null);
  return <section className="adminGrid">
    <div className="panel"><h2>Customer Accounts</h2>
      {data ? <Task>{(run,busy)=><History rows={data.customers} render={c=><><span>{c.name} · <bdi>{c.phone}</bdi> · {c.points} pts</span><button className="outline" disabled={busy} onClick={()=>run(async()=>setSelected(await api('/staff/customer/'+c.id)))}>View</button></>}/>}</Task> : <Notice>{error || 'Loading customers…'}</Notice>}
    </div>
    <div className="panel"><h2>Verify & Redeem Reward</h2><p>Match the customer’s reward code before applying their in-store discount.</p>
      <Task>{(run,busy)=><form onSubmit={e=>{
        e.preventDefault();
        const id = new FormData(e.currentTarget).get('code').trim();
        if (!selected?.reward || id !== selected.reward.id) return run(()=>{throw new Error('Select the customer and enter their active reward code.');});
        if (confirm('Redeem the '+selected.reward.discount+'% discount for '+selected.account.name+'?')) run(async()=>{
          setSelected(await api('/staff/redeem','POST',{id}));
          setData(await api('/staff/overview'));
          return 'Reward redeemed.';
        });
      }}>
        {selected && <p>{selected.account.name} · {selected.account.points} points · {selected.reward ? selected.reward.discount+'% reward available' : 'No active reward'}</p>}
        <label>Customer reward code<input name="code" required autoComplete="off"/></label>
        <button disabled={busy || !selected?.reward}>Redeem Reward</button>
      </form>}</Task>
      {selected && <><h3>Points Activity</h3><History rows={selected.transactions} render={t=><><span>{t.points} pts</span><small>{date(t.created)}</small></>}/><h3>Redeemed Rewards</h3><History rows={selected.redeemed} render={r=><><span>{r.discount}% discount</span><small>{date(r.redeemed)}</small></>}/></>}
    </div>
  </section>;
}

export function Staff({catalog,refresh,user}) {
  const tabs = ['Purchase QR','Products','Questionnaire','Customers & Rewards','Loyalty Rules'];
  const [tab,setTab] = useState(tabs[0]);
  return <section className="wrap">
    <Intro title="Staff Console">Signed in as {user.name}.</Intro>
    <div className="tabs staffTabs" aria-label="Staff sections">{tabs.map(name=><button key={name} aria-pressed={tab===name} className={tab===name?'selected':'outline'} onClick={()=>setTab(name)}>{name}</button>)}</div>
    {tab === tabs[0] && <Purchases rules={catalog.rules}/>}
    {tab === tabs[1] && <Products catalog={catalog} refresh={refresh}/>}
    {tab === tabs[2] && <Questions catalog={catalog} refresh={refresh}/>}
    {tab === tabs[3] && <Customers/>}
    {tab === tabs[4] && <Rules rules={catalog.rules} refresh={refresh}/>}
  </section>;
}

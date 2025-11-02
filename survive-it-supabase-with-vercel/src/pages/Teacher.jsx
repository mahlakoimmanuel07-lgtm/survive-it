import React from 'react'
import { Link, Routes, Route, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient.js'

export default function Teacher({ user }){
  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
      <aside className="lg:col-span-1 space-y-2">
        <NavLink to="" label="Dashboard"/>
        <NavLink to="bank" label="Question Bank"/>
        <NavLink to="builder" label="Create/Assign Quiz"/>
        <NavLink to="import" label="Import Wizard"/>
        <NavLink to="monitor" label="Live Monitor"/>
        <NavLink to="reports" label="Reports & Export"/>
      </aside>
      <main className="lg:col-span-4">
        <Routes>
          <Route index element={<Dashboard/>}/>
          <Route path="bank" element={<Bank user={user}/>}/>
          <Route path="builder" element={<Builder user={user}/>}/>
          <Route path="import" element={<ImportWizard user={user}/>}/>
          <Route path="monitor" element={<Monitor/>}/>
          <Route path="reports" element={<Reports/>}/>
        </Routes>
      </main>
    </div>
  )
}

function NavLink({ to, label }){
  return <Link to={to} className="w-full block px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50">{label}</Link>
}

function Dashboard(){
  return (
    <div className="space-y-3">
      <div className="grid sm:grid-cols-3 gap-3">
        <div className="rounded-2xl border p-4 bg-white"><div className="text-xs text-slate-500">Tip</div><div className="text-lg font-bold">Start in Question Bank</div></div>
        <div className="rounded-2xl border p-4 bg-white"><div className="text-xs text-slate-500">Then</div><div className="text-lg font-bold">Create/Assign a Quiz</div></div>
        <div className="rounded-2xl border p-4 bg-white"><div className="text-xs text-slate-500">Finally</div><div className="text-lg font-bold">Monitor live progress</div></div>
      </div>
    </div>
  )
}

function Bank({ user }){
  const [items, setItems] = React.useState([])
  const [stem, setStem] = React.useState("")
  const [type, setType] = React.useState("mcq")
  const [choices, setChoices] = React.useState(["","","",""])
  const [answers, setAnswers] = React.useState("")
  const [explanation, setExplanation] = React.useState("")
  const [tags, setTags] = React.useState("")

  React.useEffect(()=>{ (async()=>{
    const { data } = await supabase.from('question_bank').select('*').order('created_at', { ascending: false })
    setItems(data || [])
  })() },[])

  const save = async ()=>{
    if(!stem.trim()) return alert("Add a question stem.")
    let payload = { stem, type, explanation, tags, owner_id: user.id }
    if(type==='mcq'){
      payload.choices = choices.filter(Boolean).map((t,i)=> ({ text:t, is_correct: i===0 })) // first correct by default
    }else{
      payload.answers = answers.split(',').map(s=>s.trim()).filter(Boolean)
    }
    const { data, error } = await supabase.rpc('insert_question_with_children', { payload })
    if(error){ alert(error.message); return }
    setItems([data, ...items])
    setStem(""); setExplanation(""); setTags(""); setChoices(["","","",""]); setAnswers("")
  }

  const del = async (id)=>{
    const { error } = await supabase.from('question_bank').delete().eq('id', id)
    if(error){ alert(error.message); return }
    setItems(items.filter(i=>i.id!==id))
  }

  return (
    <div className="space-y-3">
      <div className="card space-y-3">
        <div className="card-title">New Question</div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm">Type</label>
          <select className="input" value={type} onChange={e=>setType(e.target.value)}>
            <option value="mcq">Multiple Choice</option>
            <option value="saq">Short Answer</option>
          </select>
          <input className="input flex-1" placeholder="Topic tags (comma separated)" value={tags} onChange={e=>setTags(e.target.value)}/>
        </div>
        <textarea className="textarea" rows="3" placeholder="Question stem" value={stem} onChange={e=>setStem(e.target.value)} />
        {type==='mcq' ? (
          <div className="grid gap-2">
            {choices.map((c,i)=> (
              <input key={i} className="input" placeholder={"Choice "+(i+1)+" (choice 1 is marked correct)"} value={c} onChange={e=> setChoices(choices.map((x,idx)=> idx===i?e.target.value:x))}/>
            ))}
          </div>
        ):(
          <input className="input" placeholder="Accepted answers (comma separated)" value={answers} onChange={e=>setAnswers(e.target.value)}/>
        )}
        <textarea className="textarea" rows="3" placeholder="Explanation / feedback" value={explanation} onChange={e=>setExplanation(e.target.value)} />
        <button className="btn btn-primary" onClick={save}>Save to Bank</button>
      </div>

      <div className="grid gap-3">
        {items.map(q=> (
          <div key={q.id} className="border rounded-xl p-3 bg-white">
            <div className="text-sm text-slate-500">{q.type.toUpperCase()} • {q.tags || "no tags"} • {new Date(q.created_at).toLocaleString()}</div>
            <div className="font-medium mt-1">{q.stem}</div>
            {q.type==='mcq' && q.choices?.length>0 && (
              <ul className="list-disc ml-5 mt-1 text-sm">
                {q.choices.map((c, idx)=> <li key={idx} className={c.is_correct? "font-semibold text-emerald-700": ""}>{c.text}</li>)}
              </ul>
            )}
            {q.type==='saq' && <div className="text-sm mt-1"><span className="text-slate-500">Accepted:</span> {(q.answers||[]).join(", ")}</div>}
            {q.explanation && <div className="text-xs text-slate-600 mt-2">{q.explanation}</div>}
            <div className="mt-2"><button className="btn btn-ghost text-rose-600" onClick={()=>del(q.id)}>Delete</button></div>
          </div>
        ))}
      </div>
    </div>
  )
}

function Builder({ user }){
  const [bank, setBank] = React.useState([])
  const [selected, setSelected] = React.useState([])
  const [title, setTitle] = React.useState("")
  const [desc, setDesc] = React.useState("")
  const [duration, setDuration] = React.useState(20)
  const [attempts, setAttempts] = React.useState(1)
  const [feedback, setFeedback] = React.useState("immediate")
  const [className, setClassName] = React.useState("Class A")
  const [classCode, setClassCode] = React.useState("")
  const [openAt, setOpenAt] = React.useState(new Date(Date.now()+5*60*1000).toISOString().slice(0,16))
  const [closeAt, setCloseAt] = React.useState(new Date(Date.now()+7*24*60*60*1000).toISOString().slice(0,16))
  const [password, setPassword] = React.useState("")

  React.useEffect(()=>{ (async()=>{
    const { data } = await supabase.from('question_bank').select('*').order('created_at', { ascending: false })
    setBank(data || [])
  })() },[])

  const createClass = async ()=>{
    const { data, error } = await supabase.rpc('create_or_get_class', { cname: className })
    if(error){ alert(error.message); return }
    setClassCode(data.code)
  }

  const createQuizAndAssign = async ()=>{
    if(!title.trim() || selected.length===0) return alert("Title and at least one question required.")
    const payload = {
      title, desc, duration, attempts, feedback_mode: feedback, owner_id: user.id,
      item_ids: selected
    }
    const { data: quiz, error: e1 } = await supabase.rpc('create_quiz_with_items', { payload })
    if(e1){ alert(e1.message); return }
    if(!classCode){ await createClass() }
    const { data: cls } = await supabase.from('classes').select('id, code').eq('code', classCode).maybeSingle()
    const { error: e2 } = await supabase.from('assignments').insert({
      quiz_id: quiz.id,
      class_id: cls.id,
      title,
      open_at: new Date(openAt).toISOString(),
      close_at: new Date(closeAt).toISOString(),
      password: password || null
    })
    if(e2){ alert(e2.message); return }
    alert("Quiz created & assigned to class "+(cls.code))
  }

  return (
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 card space-y-4">
        <div className="card-title">Build quiz</div>
        <input className="input" placeholder="Quiz title" value={title} onChange={e=>setTitle(e.target.value)} />
        <textarea className="textarea" rows="2" placeholder="Short description (optional)" value={desc} onChange={e=>setDesc(e.target.value)} />
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="flex flex-col text-sm">Duration (min)
            <input type="number" className="input" value={duration} onChange={e=>setDuration(Number(e.target.value)||0)} />
          </label>
          <label className="flex flex-col text-sm">Attempts
            <input type="number" className="input" value={attempts} onChange={e=>setAttempts(Number(e.target.value)||1)} />
          </label>
          <label className="flex flex-col text-sm">Feedback
            <select className="input" value={feedback} onChange={e=>setFeedback(e.target.value)}>
              <option value="immediate">Immediate</option>
              <option value="after">After submission</option>
            </select>
          </label>
        </div>
        <div>
          <div className="text-sm font-semibold mb-2">Select questions from bank</div>
          <div className="max-h-64 overflow-auto border rounded-xl">
            {bank.map(item=> (
              <label key={item.id} className="flex items-start gap-2 p-2 border-b last:border-b-0">
                <input type="checkbox" checked={selected.includes(item.id)} onChange={(e)=> setSelected(prev => e.target.checked ? [...prev, item.id] : prev.filter(id=>id!==item.id))}/>
                <div>
                  <div className="text-sm font-medium">{item.stem}</div>
                  <div className="text-xs text-slate-500">{item.type.toUpperCase()}</div>
                </div>
              </label>
            ))}
          </div>
        </div>
      </div>
      <div className="card space-y-3">
        <div className="card-title">Assign window & access</div>
        <div className="flex gap-2">
          <input className="input" placeholder="Class name" value={className} onChange={e=>setClassName(e.target.value)} />
          <button className="btn" onClick={createClass}>Create class</button>
        </div>
        <label className="flex flex-col text-sm">Class code
          <input className="input" value={classCode} onChange={e=>setClassCode(e.target.value)} placeholder="Auto-filled"/>
        </label>
        <label className="flex flex-col text-sm">Opens at
          <input type="datetime-local" className="input" value={openAt} onChange={e=>setOpenAt(e.target.value)} />
        </label>
        <label className="flex flex-col text-sm">Closes at
          <input type="datetime-local" className="input" value={closeAt} onChange={e=>setCloseAt(e.target.value)} />
        </label>
        <label className="flex flex-col text-sm">Password (optional)
          <input className="input" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Set a test password"/>
        </label>
        <button className="btn btn-primary w-full" onClick={createQuizAndAssign}>Create & Assign</button>
      </div>
    </div>
  )
}

function ImportWizard({ user }){
  const [step, setStep] = React.useState(0)
  const [raw, setRaw] = React.useState("")
  const [parsed, setParsed] = React.useState([])
  const [selected, setSelected] = React.useState([])

  const simulate = (n=20) => new Promise(res=>{
    let i=0; const int = setInterval(()=>{ i++; if(i>=n){ clearInterval(int); res() } }, 25)
  })

  const run = async ()=>{
    setStep(1); await simulate(25)
    setStep(2)
    const items = heuristicParse(raw)
    setParsed(items)
    setSelected(items.map(i=>i))
    setStep(3)
  }

  const doImport = async ()=>{
    for(const it of selected){
      if(it.type==='mcq'){
        const payload = { stem: it.stem, type:'mcq', explanation: it.explanation||'', tags:'import', owner_id: user.id,
          choices: it.choices.map(c=> ({ text: c.text, is_correct: c.isCorrect })) }
        await supabase.rpc('insert_question_with_children', { payload })
      }else{
        const payload = { stem: it.stem, type:'saq', explanation: it.explanation||'', tags:'import', owner_id: user.id,
          answers: it.answers || [] }
        await supabase.rpc('insert_question_with_children', { payload })
      }
    }
    alert("Imported "+selected.length+" items to your bank.")
    setStep(4)
  }

  return (
    <div className="card">
      <div className="card-title">Doc → Quiz Import Wizard</div>
      <Stepper step={step}/>
      {step===0 && (
        <div className="space-y-3">
          <div className="text-sm text-slate-600">Paste content from Word/PDF or a .txt export. Use patterns like <code>1.</code>, <code>A)</code>, <code>Answer: B</code>, <code>Explanation:</code>.</div>
          <textarea className="textarea" rows="8" placeholder="Paste content here…" value={raw} onChange={e=>setRaw(e.target.value)}/>
          <button className="btn btn-primary" disabled={!raw.trim()} onClick={run}>Extract text</button>
        </div>
      )}
      {step>0 && step<4 && <Progress percent={step===1?40: step===2?75: 90}/>}
      {step===3 && (
        <div className="mt-3">
          <div className="text-sm font-semibold mb-2">Preview & select items</div>
          <div className="max-h-72 overflow-auto border rounded-xl">
            {parsed.map((item, idx)=> (
              <label key={idx} className="p-3 border-b last:border-b-0 flex gap-2">
                <input type="checkbox" defaultChecked onChange={(e)=> {
                  setSelected(prev=> e.target.checked ? [...prev] : prev.filter((p)=> p!==item))
                }}/>
                <div>
                  <div className="text-sm font-medium">{item.stem}</div>
                  {item.type==='mcq' ? (
                    <ul className="list-disc ml-5 text-sm">{item.choices.map((c,i)=>(<li key={i} className={c.isCorrect?'text-emerald-700 font-semibold':''}>{c.text}</li>))}</ul>
                  ) : (
                    <div className="text-sm">Accepted: {(item.answers||[]).join(', ')}</div>
                  )}
                  {item.explanation && <div className="text-xs text-slate-600 mt-1">{item.explanation}</div>}
                </div>
              </label>
            ))}
          </div>
          <div className="flex gap-2 mt-3">
            <button className="btn btn-primary" onClick={doImport}>Import {selected.length} items</button>
            <button className="btn btn-ghost" onClick={()=>{ setStep(0); setParsed([]); setSelected([]); }}>Reset</button>
          </div>
        </div>
      )}
      {step===4 && <div className="mt-2 text-emerald-700">Imported successfully. Find your items in Question Bank.</div>}
    </div>
  )
}

function Monitor(){
  const [rows, setRows] = React.useState([])

  React.useEffect(()=>{ (async()=>{
    const { data } = await supabase.from('attempts_view').select('*').order('started_at', { ascending:false }).limit(50)
    setRows(data || [])
  })()
    const channel = supabase.channel('attempts_room')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'attempts' }, payload => {
        setRows(prev => [payload.new, ...prev].slice(0,50))
      }).subscribe()
    return ()=> { supabase.removeChannel(channel) }
  },[])

  return (
    <div className="card">
      <div className="card-title">Live Attempts</div>
      <div className="max-h-96 overflow-auto">
        {rows.map(r=> (
          <div key={r.id} className="px-3 py-2 border-b last:border-b-0 text-sm flex items-center justify-between">
            <div>
              <div className="font-medium">{r.student_name || 'Student'}</div>
              <div className="text-xs text-slate-500">{new Date(r.started_at).toLocaleString()} • {r.assignment_title}</div>
            </div>
            <div className="text-sm">{r.submitted_at ? Math.round((r.score||0)*100)+'%' : 'In progress'}</div>
          </div>
        ))}
        {rows.length===0 && <div className="p-3 text-sm text-slate-500">Waiting for students…</div>}
      </div>
    </div>
  )
}

function Reports(){
  const [rows, setRows] = React.useState([])

  const load = async ()=>{
    const { data } = await supabase.from('attempts_view').select('*').order('submitted_at', { ascending:false })
    setRows(data || [])
  }
  React.useEffect(()=>{ load() },[])

  const csv = (rows)=> rows.map(r => [
    r.assignment_title, r.student_name, (r.score?Math.round(r.score*100)+'%':''), r.submitted_at||''
  ].map(x => `"${String(x||'').replaceAll('"','""')}"`).join(',')).join('\n')

  const download = ()=>{
    const content = ['"Assignment","Student","Score","SubmittedAt"', csv(rows)].join('\n')
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = 'surviveit-grades.csv'; a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="card space-y-2">
      <div className="card-title">Exports</div>
      <button className="btn btn-primary" onClick={download}>Export Grades (CSV)</button>
    </div>
  )
}

function Stepper({ step }){
  const steps = ["Upload", "Extract", "Detect", "Import", "Done"]
  return (
    <div className="flex items-center gap-2 my-2">
      {steps.map((s,i)=> (
        <div key={i} className="flex items-center gap-2">
          <div className={"w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border "+(i<=step?"bg-primary text-white border-primary":"bg-white text-slate-500 border-slate-300")}>{i+1}</div>
          <div className={"text-xs "+(i===step?"font-semibold":"text-slate-500")}>{s}</div>
          {i<steps.length-1 && <div className="w-8 h-px bg-slate-300 mx-1"></div>}
        </div>
      ))}
    </div>
  )
}
function Progress({ percent }){ return <div className="w-full bg-slate-100 rounded-full overflow-hidden"><div className="h-2 bg-primary transition-all" style={{ width: percent+'%' }}/></div> }

function heuristicParse(text){
  const lines = text.split(/\r?\n/)
  const items = []
  let i=0
  while(i<lines.length){
    let L = lines[i].trim()
    const m = L.match(/^(\d+)[\).\-\s]+(.*)$/)
    if(m){
      let stem = m[2].trim()
      const choices = []
      const answers = []
      let explanation = ""
      i++
      while(i<lines.length){
        let C = lines[i].trim()
        if(!C){ i++; continue }
        if(/^\d+[\).\-\s]+/.test(C)) break
        const opt = C.match(/^[A-Ha-h][\).\-\s]+(.*)$/)
        if(opt){
          let t = opt[1].trim()
          const star = /\*$/.test(t); t = t.replace(/\*$/, '').trim()
          choices.push({ text:t, isCorrect: star }); i++; continue
        }
        const ans = C.match(/^Answer\s*:\s*([A-Ha-h].*)$/i)
        if(ans){
          const letters = ans[1].replace(/[^A-Ha-h]/g,'').toUpperCase().split('')
          choices.forEach((c, idx)=>{ if(letters.includes(String.fromCharCode(65+idx))) c.isCorrect = true })
          i++; continue
        }
        const exp = C.match(/^Explanation\s*:\s*(.*)$/i)
        if(exp){
          explanation = exp[1]; i++
          while(i<lines.length && lines[i].trim()){ explanation += "\n"+lines[i].trim(); i++ }
          continue
        }
        const saq = C.match(/^Accepted\s*:\s*(.*)$/i)
        if(saq){
          saq[1].split(/,|;|\|/).forEach(x=> answers.push(x.trim()))
          i++; continue
        }
        i++
      }
      if(choices.length) items.push({ type:'mcq', stem, choices, explanation })
      else items.push({ type:'saq', stem, answers, explanation })
      continue
    }
    i++
  }
  return items
}

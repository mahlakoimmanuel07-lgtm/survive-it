import React from 'react'
import { supabase } from '../lib/supabaseClient.js'

export default function Student({ user }){
  const [classCode, setClassCode] = React.useState("")
  const [name, setName] = React.useState("")
  const [available, setAvailable] = React.useState([])
  const [view, setView] = React.useState("list")
  const [running, setRunning] = React.useState(null)

  React.useEffect(()=>{
    // Ensure profile exists with default role
    async function ensureProfile(){
      if(!user) return
      await supabase.from('profiles').upsert({ id: user.id, role: 'student', full_name: name || user.email }, { onConflict: 'id' })
    }
    ensureProfile()
  }, [user, name])

  const joinAndLoad = async ()=>{
    if(!classCode.trim()) return alert("Enter class code")
    const { data: cls, error } = await supabase.from('classes').select('id, code').eq('code', classCode).maybeSingle()
    if(error || !cls){ alert("Class not found"); return }
    if(user){
      await supabase.from('enrollments').upsert({ class_id: cls.id, user_id: user.id }, { onConflict: 'class_id,user_id' })
    }
    const { data } = await supabase.from('available_assignments').select('*').eq('class_code', classCode)
    setAvailable(data || [])
  }

  const start = async (a)=>{
    if(!user){ alert("Sign in from header (magic link), then return here."); return }
    const { data, error } = await supabase.rpc('start_attempt', { assignment_id: a.assignment_id })
    if(error){ alert(error.message); return }
    setRunning(data)
    setView('take')
  }

  return (
    <div className="max-w-3xl mx-auto">
      {view==='list' && (
        <div className="space-y-4">
          <div className="card">
            <div className="card-title">Join class</div>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="flex flex-col text-sm">Your name
                <input className="input" value={name} onChange={e=>setName(e.target.value)} placeholder="e.g., Thabo Maseko"/>
              </label>
              <label className="flex flex-col text-sm">Class code
                <input className="input" value={classCode} onChange={e=>setClassCode(e.target.value)} placeholder="e.g., ABC-123"/>
              </label>
              <div className="flex items-end"><button className="btn btn-primary" onClick={joinAndLoad}>Load assessments</button></div>
            </div>
          </div>
          <div className="card">
            <div className="card-title">Available assessments</div>
            <div className="grid gap-2">
              {available.map(a=> (
                <div key={a.assignment_id} className="border rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <div className="font-medium">{a.assignment_title}</div>
                    <div className="text-xs text-slate-500">Open: {new Date(a.open_at).toLocaleString()} • Close: {new Date(a.close_at).toLocaleString()} • Class {a.class_code}</div>
                  </div>
                  <button className="btn btn-primary" onClick={()=>start(a)}>Start</button>
                </div>
              ))}
              {available.length===0 && <div className="text-sm text-slate-500">No open assessments for this class code.</div>}
            </div>
          </div>
        </div>
      )}
      {view==='take' && running && <Take attempt={running} onDone={()=>{ setView('list'); setRunning(null); joinAndLoad() }}/>}
    </div>
  )
}

function Take({ attempt, onDone }){
  const [state, setState] = React.useState(attempt)
  const [idx, setIdx] = React.useState(0)
  const [remaining, setRemaining] = React.useState(attempt.duration_sec || 0)

  React.useEffect(()=>{
    const t = setInterval(()=> setRemaining(r=> Math.max(0, r-1)), 1000)
    return ()=> clearInterval(t)
  },[])

  React.useEffect(()=>{
    if(remaining===0) submit()
  }, [remaining])

  const current = state.items[idx]
  const total = state.items.length

  const answerMCQ = async (choiceIndex)=>{
    const { data, error } = await supabase.rpc('answer_mcq', { attempt_id: state.id, question_id: current.question_id, choice_index: choiceIndex })
    if(error){ alert(error.message); return }
    setState(s => ({ ...s, items: s.items.map((it,i)=> i===idx? { ...it, answer_index: choiceIndex, is_correct: data.is_correct } : it ) }))
  }
  const answerSAQ = async (text)=>{
    const { data, error } = await supabase.rpc('answer_saq', { attempt_id: state.id, question_id: current.question_id, text })
    if(error){ alert(error.message); return }
    setState(s => ({ ...s, items: s.items.map((it,i)=> i===idx? { ...it, answer_text: text, is_correct: data.is_correct } : it ) }))
  }

  const next = ()=> setIdx(i => Math.min(i+1, total-1))
  const prev = ()=> setIdx(i => Math.max(i-1, 0))

  const submit = async ()=>{
    if(!confirm("Submit now?")) return
    const { data, error } = await supabase.rpc('submit_attempt', { attempt_id: state.id })
    if(error){ alert(error.message); return }
    alert("Submitted. Score: "+Math.round((data.score||0)*100)+"%")
    onDone()
  }

  const mm = String(Math.floor(remaining/60)).padStart(2,'0')
  const ss = String(remaining%60).padStart(2,'0')

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-sm text-slate-500">Question {idx+1} of {total}</div>
        <div className={"px-3 py-1 rounded-full text-white "+(remaining<30?"bg-rose-600": remaining<60?"bg-amber-500":"bg-emerald-600")}>{mm}:{ss}</div>
      </div>
      <div className="card">
        <div className="font-medium text-lg">{current.stem}</div>
        {current.type==='mcq' && (
          <div className="mt-3 space-y-2">
            {current.choices.map((c,i)=> (
              <label key={i} className={"flex items-center gap-2 border rounded-xl p-2 cursor-pointer "+(current.answer_index===i?"border-primary bg-blue-50":"hover:bg-slate-50")}>
                <input type="radio" name="mcq" checked={current.answer_index===i} onChange={()=>answerMCQ(i)} />
                <div>{c.text}</div>
              </label>
            ))}
          </div>
        )}
        {current.type==='saq' && (
          <input className="input mt-3" placeholder="Type your answer" value={current.answer_text||""} onChange={e=>answerSAQ(e.target.value)} />
        )}
      </div>
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button className="btn btn-ghost" onClick={prev} disabled={idx===0}>Previous</button>
          <button className="btn btn-ghost" onClick={next} disabled={idx===total-1}>Next</button>
        </div>
        <button className="btn btn-primary" onClick={submit}>Submit</button>
      </div>
    </div>
  )
}

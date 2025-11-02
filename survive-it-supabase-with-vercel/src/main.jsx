import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom'
import './styles.css'
import Teacher from './pages/Teacher.jsx'
import Student from './pages/Student.jsx'
import Admin from './pages/Admin.jsx'
import { supabase } from './lib/supabaseClient.js'

function AppShell(){
  const [user, setUser] = React.useState(null)
  const [role, setRole] = React.useState(null)

  React.useEffect(()=>{
    supabase.auth.getUser().then(({ data }) => setUser(data.user || null))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user || null)
    })
    return () => sub.subscription.unsubscribe()
  },[])

  React.useEffect(()=>{
    // Fetch role from profile
    async function run(){
      if(!user){ setRole(null); return }
      const { data, error } = await supabase.from('profiles').select('role, full_name').eq('id', user.id).maybeSingle()
      if(!error && data){ setRole(data.role || 'student') }
    }
    run()
  }, [user])

  return (
    <BrowserRouter>
      <Header user={user} role={role}/>
      <div className="max-w-7xl mx-auto p-4">
        <Routes>
          <Route path="/" element={<Home user={user} role={role} />} />
          <Route path="/teacher/*" element={<RequireAuth user={user}><Teacher user={user}/></RequireAuth>} />
          <Route path="/student/*" element={<Student user={user}/>} />
          <Route path="/admin/*" element={<RequireAuth user={user}><Admin user={user}/></RequireAuth>} />
        </Routes>
      </div>
      <Footer/>
    </BrowserRouter>
  )
}

function RequireAuth({ user, children }){
  const nav = useNavigate()
  React.useEffect(()=>{
    if(!user) nav('/')
  }, [user])
  return children
}

function Header({ user, role }){
  const nav = useNavigate()
  const [copied, setCopied] = React.useState(false)
  const copy = (path)=> {
    navigator.clipboard.writeText(`${location.origin}${path}`).then(()=>{
      setCopied(true); setTimeout(()=>setCopied(false), 1200)
    })
  }
  return (
    <header className="w-full border-b bg-white/80 backdrop-blur sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
        <img src="/logo.svg" alt="School Logo" className="w-10 h-10 rounded-xl object-cover border"/>
        <div>
          <div className="text-xl font-extrabold tracking-tight">Survive It — Cloud</div>
          <div className="text-xs text-slate-500 -mt-0.5">Supabase + Realtime + Auth</div>
        </div>
        <nav className="ml-auto flex items-center gap-2">
          <Link to="/teacher" className="btn-secondary text-sm">Teacher</Link>
          <Link to="/student" className="btn-secondary text-sm">Student</Link>
          <Link to="/admin" className="btn-secondary text-sm">Admin</Link>
          <div className="h-6 w-px bg-slate-200 mx-2"></div>
          <button className="btn-secondary text-sm" onClick={()=>copy('/teacher')}>Teacher link</button>
          <button className="btn-secondary text-sm" onClick={()=>copy('/student')}>Student link</button>
          {copied && <span className="text-xs text-emerald-600 ml-1">Copied</span>}
          <div className="h-6 w-px bg-slate-200 mx-2"></div>
          {user ? (
            <button className="btn-secondary text-sm" onClick={async()=>{ await supabase.auth.signOut() }}>Sign out</button>
          ) : (
            <button className="btn-secondary text-sm" onClick={async()=>{
              const email = prompt("Enter email for magic link sign-in:")
              if(!email) return
              const { error } = await supabase.auth.signInWithOtp({ email })
              if(error) alert(error.message); else alert("Magic sign-in link sent. Check your email.")
            }}>Sign in</button>
          )}
        </nav>
      </div>
    </header>
  )
}

function Home({ user, role }){
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="card">
        <div className="card-title">For Teachers</div>
        <p className="text-sm text-slate-600">Create classes, build question banks, convert Word/PDF to quizzes, set timers and windows, and monitor attempts in real time.</p>
        <div className="mt-3"><a className="btn btn-primary" href="/teacher">Go to Teacher</a></div>
      </div>
      <div className="card">
        <div className="card-title">For Students</div>
        <p className="text-sm text-slate-600">Join with a class code, start assigned quizzes, autosave progress, and submit before the timer ends.</p>
        <div className="mt-3"><a className="btn btn-primary" href="/student">Go to Student</a></div>
      </div>
    </div>
  )
}

function Footer(){
  return <footer className="py-8 text-center text-xs text-slate-500">© {new Date().getFullYear()} Survive It — Cloud Starter. Deploy to Vercel and connect Supabase.</footer>
}

createRoot(document.getElementById('root')).render(<AppShell/>)

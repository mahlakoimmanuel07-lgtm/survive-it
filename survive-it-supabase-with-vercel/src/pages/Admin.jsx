import React from 'react'
import { supabase } from '../lib/supabaseClient.js'

export default function Admin({ user }){
  const [color, setColor] = React.useState('#2563eb')
  React.useEffect(()=>{ document.documentElement.style.setProperty('--si-primary', color) }, [color])
  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="card space-y-3">
        <div className="card-title">Branding</div>
        <label className="flex items-center gap-3">Primary color
          <input type="color" className="h-8 w-12 border rounded" value={color} onChange={e=>setColor(e.target.value)}/>
        </label>
      </div>
      <div className="card space-y-3">
        <div className="card-title">Users</div>
        <div className="text-sm text-slate-600">Sign-in uses Supabase magic links from the header. Set teacher roles directly in the database (profiles.role = 'teacher').</div>
      </div>
    </div>
  )
}

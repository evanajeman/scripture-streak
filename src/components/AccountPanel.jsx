import { useEffect, useState } from "react";
import { supabase, supabaseConfigured } from "../lib/supabase";
import { ArrowLeft, UserPlus, Users, Bell, Check, X, Search, LogOut } from "lucide-react";

export default function AccountPanel({ onClose, onSession }) {
  const [session,setSession] = useState(null);
  const [mode,setMode] = useState("signin");
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [username,setUsername] = useState("");
  const [displayName,setDisplayName] = useState("");
  const [searchName,setSearchName] = useState("");
  const [profile,setProfile] = useState(null);
  const [connections,setConnections] = useState([]);
  const [reminders,setReminders] = useState([]);
  const [profiles,setProfiles] = useState({});
  const [message,setMessage] = useState("");
  const [busy,setBusy] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({data}) => setSession(data.session));
    const {data:{subscription}} = supabase.auth.onAuthStateChange((_event,next) => {
      setSession(next);
      onSession?.(next);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function loadSocial(user) {
    if (!supabase || !user) return;
    const [{data:me},{data:rows,error},{data:reminderRows}] = await Promise.all([
      supabase.from("profiles").select("id,username,display_name").eq("id",user.id).maybeSingle(),
      supabase.from("friend_connections").select("id,sender_id,recipient_id,status,created_at").or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order("created_at",{ascending:false}),
      supabase.from("friend_reminders").select("id,sender_id,message,created_at,read_at").eq("recipient_id",user.id).order("created_at",{ascending:false}).limit(20)
    ]);
    if (error) { setMessage(error.message); return; }
    setProfile(me);
    setConnections(rows || []);
    setReminders(reminderRows || []);
    const ids=[...new Set((rows||[]).map(r=>r.sender_id===user.id?r.recipient_id:r.sender_id))];
    if(ids.length){
      const {data:people}=await supabase.from("profiles").select("id,username,display_name").in("id",ids);
      setProfiles(Object.fromEntries((people||[]).map(p=>[p.id,p])));
    } else setProfiles({});
  }
  useEffect(() => { if(session?.user) loadSocial(session.user); },[session?.user?.id]);

  async function submitAuth(e) {
    e.preventDefault(); setBusy(true); setMessage("");
    try {
      if(mode==="signup") {
        const clean=username.trim().toLowerCase();
        if(!/^[a-z0-9_]{3,18}$/.test(clean)) throw new Error("Username must be 3–18 characters using letters, numbers, or underscores.");
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{username:clean,display_name:displayName.trim().slice(0,32)}}});
        if(error) throw error;
        if(data.session) { setSession(data.session); onSession?.(data.session); setMessage("Account created."); }
        else setMessage("Check your email to confirm your account, then sign in.");
      } else {
        const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(error) throw error;
        setSession(data.session); onSession?.(data.session); setMessage("Signed in.");
      }
    } catch(e){setMessage(e.message || "Could not complete account action.");}
    finally{setBusy(false);}
  }
  async function searchAndRequest(e) {
    e.preventDefault(); if(!session) return;
    setBusy(true); setMessage("");
    try {
      const term=searchName.trim().toLowerCase();
      if(term===profile?.username) throw new Error("You cannot add your own account.");
      const {data:person,error}=await supabase.from("profiles").select("id,username,display_name").eq("username",term).maybeSingle();
      if(error) throw error;
      if(!person) throw new Error("No account found with that username.");
      const existing=connections.find(c=>c.sender_id===person.id||c.recipient_id===person.id);
      if(existing) throw new Error("A request or friendship already exists with this account.");
      const {error:insertError}=await supabase.from("friend_connections").insert({sender_id:session.user.id,recipient_id:person.id,status:"pending"});
      if(insertError) throw insertError;
      setMessage("Friend request sent."); setSearchName(""); await loadSocial(session.user);
    }catch(e){setMessage(e.message || "Could not send request.");}
    finally{setBusy(false);}
  }
  async function updateRequest(id,status) {
    setBusy(true); setMessage("");
    const {error}=await supabase.from("friend_connections").update({status}).eq("id",id).eq("recipient_id",session.user.id);
    if(error) setMessage(error.message); else {setMessage(status==="accepted"?"Friend request accepted.":"Request declined."); await loadSocial(session.user);}
    setBusy(false);
  }
  async function removeFriend(id) {
    const {error}=await supabase.from("friend_connections").delete().eq("id",id);
    if(error) setMessage(error.message); else {setMessage("Friend removed."); await loadSocial(session.user);}
  }
  async function remind(friendId) {
    setBusy(true); setMessage("");
    const {error}=await supabase.rpc("send_friend_reminder",{recipient:friendId});
    setMessage(error ? error.message : "Reminder sent.");
    setBusy(false);
  }
  async function markReminderRead(id) {
    const {error}=await supabase.from("friend_reminders").update({read_at:new Date().toISOString()}).eq("id",id).eq("recipient_id",session.user.id);
    if(error) setMessage(error.message); else setReminders(old=>old.map(r=>r.id===id?{...r,read_at:new Date().toISOString()}:r));
  }
  async function signOut() {
    await supabase.auth.signOut(); setSession(null); setProfile(null); setConnections([]); setReminders([]); onSession?.(null);
  }
  if(!supabaseConfigured) return <section className="account-panel"><button className="back-link" onClick={onClose}><ArrowLeft size={16}/> Back</button><h1>Account setup needed</h1><p className="muted">Add the Supabase project URL and public anon key to the deployment environment before accounts and friends can be used.</p><p>See <b>SUPABASE-SETUP.md</b> in the GitHub repository.</p></section>;

  return <section className="account-panel">
    <button className="back-link" onClick={onClose}><ArrowLeft size={16}/> Back</button>
    {!session ? <>
      <div className="eyebrow">SCRIPTURE STREAK ACCOUNT</div><h1>{mode==="signin"?"Welcome back":"Create your account"}</h1>
      <p className="muted">Sign in to keep reading progress across devices and connect with friends.</p>
      <form className="account-form" onSubmit={submitAuth}>
        {mode==="signup" && <><label>Username<input required minLength="3" maxLength="18" pattern="[A-Za-z0-9_]+" value={username} onChange={e=>setUsername(e.target.value)} placeholder="scripture_reader"/></label><label>Display name<input maxLength="32" value={displayName} onChange={e=>setDisplayName(e.target.value)} placeholder="How friends see you"/></label></>}
        <label>Email<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input type="password" required minLength="8" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
        <button className="primary" disabled={busy}>{busy?"Please wait…":mode==="signin"?"Sign in":"Create account"}</button>
      </form>
      <button className="text-button" onClick={()=>{setMode(mode==="signin"?"signup":"signin");setMessage("");}}>{mode==="signin"?"Need an account? Sign up":"Already registered? Sign in"}</button>
    </> : <>
      <div className="account-heading"><div><div className="eyebrow">YOUR ACCOUNT</div><h1>{profile?.display_name || profile?.username || "Reader"}</h1><p className="muted">@{profile?.username || "loading profile"}</p></div><button className="secondary" onClick={signOut}><LogOut size={16}/> Sign out</button></div>
      <div className="social-card"><h2><UserPlus size={19}/> Add a friend</h2><form className="friend-search" onSubmit={searchAndRequest}><input value={searchName} onChange={e=>setSearchName(e.target.value)} placeholder="Exact username" required/><button className="primary" disabled={busy}><Search size={16}/> Find</button></form></div>
      <div className="social-card"><h2><Users size={19}/> Friend requests</h2>
        {connections.filter(c=>c.status==="pending"&&c.recipient_id===session.user.id).length===0 && <p className="muted">No incoming requests.</p>}
        {connections.filter(c=>c.status==="pending"&&c.recipient_id===session.user.id).map(c=><div className="friend-row" key={c.id}><span><b>{profiles[c.sender_id]?.display_name||profiles[c.sender_id]?.username||"Reader"}</b><small>@{profiles[c.sender_id]?.username}</small></span><div><button className="icon-action" aria-label="Accept request" onClick={()=>updateRequest(c.id,"accepted")}><Check size={17}/></button><button className="icon-action danger" aria-label="Decline request" onClick={()=>updateRequest(c.id,"declined")}><X size={17}/></button></div></div>)}
      </div>
      <div className="social-card"><h2><Bell size={19}/> Reading reminders</h2>
        {reminders.length===0 && <p className="muted">No reminders yet.</p>}
        {reminders.map(r=><div className="friend-row" key={r.id}><span><b>{r.message}</b><small>{profiles[r.sender_id]?.display_name||profiles[r.sender_id]?.username||"A friend"} · {new Date(r.created_at).toLocaleString()}</small></span>{!r.read_at && <button className="text-button" onClick={()=>markReminderRead(r.id)}>Mark read</button>}</div>)}
      </div>
      <div className="social-card"><h2><Users size={19}/> Friends</h2>
        {connections.filter(c=>c.status==="accepted").length===0 && <p className="muted">Your accepted friends will appear here.</p>}
        {connections.filter(c=>c.status==="accepted").map(c=>{const id=c.sender_id===session.user.id?c.recipient_id:c.sender_id;const p=profiles[id];return <div className="friend-row" key={c.id}><span><b>{p?.display_name||p?.username||"Reader"}</b><small>@{p?.username}</small></span><div><button className="icon-action" title="Send reading reminder" onClick={()=>remind(id)} disabled={busy}><Bell size={17}/></button><button className="text-button" onClick={()=>removeFriend(c.id)}>Remove</button></div></div>;})}
      </div>
      {connections.filter(c=>c.status==="pending"&&c.sender_id===session.user.id).length>0 && <div className="social-card"><h2>Sent requests</h2>{connections.filter(c=>c.status==="pending"&&c.sender_id===session.user.id).map(c=><p key={c.id}>Waiting for @{profiles[c.recipient_id]?.username || "reader"}</p>)}</div>}
    </>}
    {message && <div className="notice">{message}</div>}
    <p className="privacy-note">Only your username and display name are shown to other readers. There is no public email, location, or direct messaging.</p>
  </section>;
}

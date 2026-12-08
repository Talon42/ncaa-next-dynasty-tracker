import React,{useState,useEffect} from "react";
import {createRoot} from "react-dom/client";
import {Menu,Search,Home,Users,ChartNoAxesCombined,Settings,PanelLeftClose,PanelLeftOpen,ArrowUp,ArrowDown,ChevronsUpDown} from "lucide-react";
import {usePassingData} from "../../shared/use-passing-data.js";
import {displayStat} from "../../shared/display-stat.js";
import "./styles/index.css";

const meta=[{key:"rank",label:"RNK"},{key:"jersey",label:"#"},{key:"playerName",label:"PLAYER"},{key:"position",label:"POS"},{key:"classYear",label:"YR"},{key:"gp",label:"G"}];
function App(){
 const view=usePassingData(), [open,setOpen]=useState(false), [collapsed,setCollapsed]=useState(false), dark=new URLSearchParams(location.search).get("theme")==="dark";
 useEffect(()=>{document.documentElement.dataset.theme=dark?"dark":"light"},[dark]);
 const cols=[...meta,...view.columns.map(c=>({key:c.key,label:c.label,fullLabel:c.fullLabel,stat:true}))];
 const value=(r,k)=>k==="rank"?r.rank:k==="jersey"?(r.jersey==null?"":`#${r.jersey}`):k==="playerName"?<><span className="avatar avatar--sm"><img src={r.logo} alt=""/></span> <span className="table__cell-primary">{r.playerName}</span><br/><small className="table__cell-muted">{r.teamName}</small></>:k==="position"?r.position:k==="classYear"?r.classYear:k==="gp"?displayStat(r.gp):displayStat(r.values[k]);
 const sortIcon=(key)=>view.filters.sort===key?(view.filters.direction==="asc"?<ArrowUp size={13}/>:<ArrowDown size={13}/>):<ChevronsUpDown size={13}/>;
 const filter=(label,key,opts,fn)=> <label className="field" key={label}><span className="field__label">{label}</span><span className="select__wrapper"><select className="select" aria-label={label} value={view.filters[key]} onChange={e=>fn(e.target.value)}>{opts.map(o=><option value={typeof o==="object"?o.id:o} key={typeof o==="object"?o.id:o}>{typeof o==="object"?o.name:o==="All"?`All ${label.toLowerCase()}s`:o}</option>)}</select></span></label>;
 return <div className={`app-shell${open?" app-shell--nav-open":""}`}>
  <div className="sidebar__backdrop" onClick={()=>setOpen(false)} aria-hidden="true" style={{display:open?undefined:"none"}}/><aside className={`sidebar${collapsed?" sidebar--collapsed":""}`} data-mobile-open={open||undefined} aria-label="Main navigation">
   <div className="sidebar__header"><span className="sidebar__mark">V</span>{!collapsed&&<span className="sidebar__text-logo"><span className="sidebar__text-logo-brand">Vital</span> <span className="sidebar__text-logo-sub">Admin</span></span>}</div>
   <nav className="sidebar__nav"><div className="sidebar__section"><p className="sidebar__section-label">Workspace</p><ul className="sidebar__list">{[[Home,"Dashboard"],[Users,"Player Stats"],[ChartNoAxesCombined,"Team Stats"],[Settings,"Settings"]].map(([Icon,label],i)=><li key={label}><a className={`sidebar__link${i===1?" sidebar__link--active":""}`} aria-current={i===1?"page":undefined} aria-disabled={i!==1} tabIndex={i===1?0:-1} onClick={i===1?undefined:(event)=>event.preventDefault()} title={collapsed?label:undefined} href="#"><span className="sidebar__link-icon"><Icon size={16}/></span><span>{label}</span></a></li>)}</ul></div></nav>
   <div className="sidebar__footer"><button type="button" className="sidebar__collapse-btn" onClick={()=>setCollapsed(!collapsed)} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"}>{collapsed?<PanelLeftOpen size={16}/>:<PanelLeftClose size={16}/>}<span>Collapse</span></button></div>
  </aside><div className={`main-area${collapsed?" main-area--collapsed":""}`}>
   <header className="topbar"><button type="button" className="icon-btn topbar__mobile-trigger" aria-label="Open navigation" onClick={()=>setOpen(!open)}><Menu size={18}/></button><div className="topbar__search" role="search"><Search size={14} className="topbar__search-icon"/><input className="topbar__search-input" aria-label="Search" placeholder="Search" disabled/></div><div className="topbar__actions"><button type="button" className="icon-btn" aria-label="Theme preview only" disabled>{dark?"☼":"☾"}</button><span className="topbar__divider"/><span className="avatar">AF</span></div></header>
   <main className="page"><div className="page-header"><div><div className="page-header__breadcrumbs">Dashboard / Player Stats / Passing</div><h1 className="page-header__title">Player Passing Stats</h1><p className="page-header__description">Passing leaders for the {view.data.meta.season} season</p></div><div className="page-header__actions"><button className="btn btn--secondary" disabled title="Preview only">Actions</button></div></div>
    <section className="card"><header className="card__header"><div><h2 className="card__title">Passing statistics</h2><p className="card__description">{view.rows.length} player rows · fixture preview · read only</p></div><span className="badge badge--success">READ ONLY</span></header>
     <div className="card__content"><div className="table__toolbar">
      {filter("Season","season",view.data.seasons.map(String),v=>view.update("season",v))}
      {filter("Conference","conference",["All",...view.conferences],v=>{view.update("conference",v);view.update("team","All")})}
      {filter("Team","team",[{id:"All",name:"All teams"},...view.teams],v=>{view.update("team",v);if(v!=="All")view.update("conference","All")})}
      {filter("Position","position",["All",...view.positions],v=>view.update("position",v))}
      <label className="field"><span className="field__label">Player</span><input className="input" aria-label="Search player" placeholder="Name or PGID" value={view.filters.search} onChange={e=>view.update("search",e.target.value)}/></label>
      <label className="field"><span className="field__label">Qualified</span><input type="checkbox" aria-label="Qualified leaders only" checked={view.filters.qualifier} onChange={e=>view.update("qualifier",e.target.checked)}/></label><button className="btn btn--ghost" onClick={view.reset}>Reset</button></div>
      <div className="table-wrapper"><table className="table"><thead className="table__head"><tr>{cols.map(c=><th key={c.key} scope="col" className={`table__th${c.stat?" table__th--end":""}`} title={c.fullLabel}><button className="table__sort-btn" type="button" onClick={()=>view.sortBy(c.key)}>{c.label}{sortIcon(c.key)}</button></th>)}</tr></thead><tbody>{view.rows.map(r=><tr className="table__row" key={r.uid}>{cols.map(c=><td className={`table__td${c.stat?" table__cell-num":""}`} key={c.key}>{value(r,c.key)}</td>)}</tr>)}</tbody></table></div>
     </div></section>
   </main>
  </div>
 </div>
}
createRoot(document.getElementById("root")).render(<App/>);

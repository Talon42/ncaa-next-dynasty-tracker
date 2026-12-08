import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { RiArrowDownSLine, RiCalendar2Line, RiHome2Line, RiListCheck, RiMenuLine, RiMore2Fill, RiSettings5Line, RiTrophyLine, RiUserLine, RiUserSettingsLine, RiTeamLine } from "@remixicon/react";
import { Button } from "./components/Button.tsx";
import { Input } from "./components/Input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/Select.tsx";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "./components/Drawer.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRoot, TableRow } from "./components/Table.tsx";
import { cx, focusRing } from "./lib/utils.ts";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";
import "@fontsource-variable/inter";
import "./tremor.css";

const navigation = [[RiHome2Line,"Overview"],[RiCalendar2Line,"Schedule"],[RiTeamLine,"Teams"],[RiListCheck,"Player Stats"],[RiUserLine,"Team Stats"],[RiUserSettingsLine,"Recruiting"],[RiTrophyLine,"Awards"]];

function Filter({ label, value, options, onChange }) {
  return <div className="flex min-w-32 flex-1 flex-col gap-2"><label className="text-xs font-medium text-gray-600 dark:text-gray-400" htmlFor={`tr-${label.toLowerCase()}`}>{label}</label><Select value={value} onValueChange={onChange}><SelectTrigger id={`tr-${label.toLowerCase()}`} aria-label={label} className="w-full"><SelectValue/></SelectTrigger><SelectContent>{options.map(([optionValue,text])=><SelectItem key={optionValue} value={optionValue}>{text}</SelectItem>)}</SelectContent></Select></div>;
}

function SideLinks({ mobile = false, close }) {
  return <nav aria-label={mobile?"Core mobile navigation links":"Core navigation links"} className="flex flex-1 flex-col space-y-10"><ul role="list" className="space-y-0.5">{navigation.map(([Icon,label])=><li key={label}><a href="#" onClick={(event)=>{event.preventDefault();close?.();}} aria-current={label==="Player Stats"?"page":undefined} aria-disabled={label!=="Player Stats"} tabIndex={label==="Player Stats"?0:-1} className={cx(label==="Player Stats"?"text-indigo-600 dark:text-indigo-400":"pointer-events-none text-gray-500 dark:text-gray-600","flex items-center gap-x-2.5 rounded-md px-2 py-1.5 text-sm font-medium transition hover:bg-gray-100 hover:text-gray-900 hover:dark:bg-gray-900 hover:dark:text-gray-50",focusRing)}><Icon className="size-4 shrink-0" aria-hidden="true"/>{label}</a></li>)}</ul><div><span className="text-xs font-medium leading-6 text-gray-500">Shortcuts</span><ul role="list" className="space-y-0.5"><li><button type="button" disabled className="flex w-full items-center gap-x-2.5 rounded-md px-2 py-1.5 text-left text-sm font-medium text-gray-500 dark:text-gray-600"><RiSettings5Line className="size-4"/>Preferences <small>Preview only</small></button></li></ul></div></nav>;
}

function App() {
  const view = usePassingData();
  const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
  useEffect(() => { document.documentElement.classList.toggle("dark",theme==="dark"); },[theme]);
  const sortDirection = (key) => view.filters.sort===key?(view.filters.direction==="asc"?" ↑":" ↓"):"";

  const filters = <div className="grid grid-cols-1 gap-4 border-b border-gray-200 px-4 py-5 sm:grid-cols-2 lg:grid-cols-4 dark:border-gray-800">
    <Filter label="Season" value={view.filters.season} options={view.data.seasons.map((year)=>[String(year),String(year)])} onChange={(value)=>view.update("season",value)}/>
    <Filter label="Conference" value={view.filters.conference} options={[["All","All conferences"],...view.conferences.map((item)=>[item,item])]} onChange={(value)=>{view.update("conference",value);view.update("team","All");}}/>
    <Filter label="Team" value={view.filters.team} options={[["All","All teams"],...view.teams.map((team)=>[team.id,team.name])]} onChange={(value)=>{view.update("team",value);if(value!=="All")view.update("conference","All");}}/>
    <Filter label="Position" value={view.filters.position} options={[["All","All positions"],...view.positions.map((item)=>[item,item])]} onChange={(value)=>view.update("position",value)}/>
    <div className="flex min-w-0 flex-col gap-2 sm:col-span-2 lg:col-span-3"><label className="text-xs font-medium text-gray-600 dark:text-gray-400" htmlFor="tr-player">Player</label><Input id="tr-player" aria-label="Search player" type="search" placeholder="Name or PGID" value={view.filters.search} onChange={(event)=>view.update("search",event.target.value)}/></div>
    <div className="flex items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"><input aria-label="Qualified leaders only" type="checkbox" className="size-4 accent-indigo-600" checked={view.filters.qualifier} onChange={(event)=>view.update("qualifier",event.target.checked)}/>Qualified</label><Button variant="secondary" onClick={view.reset}>Reset</Button></div>
  </div>;

  return <div className="min-h-screen bg-white font-sans text-gray-900 dark:bg-gray-950 dark:text-gray-50">
    <nav className="hidden lg:fixed lg:inset-y-0 lg:z-50 lg:flex lg:w-72 lg:flex-col"><aside className="flex grow flex-col gap-y-6 overflow-y-auto border-r border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-950">
      <button type="button" disabled title="Workspace selector preview only" className={cx("flex w-full items-center gap-x-2.5 rounded-md border border-gray-300 bg-white p-2 text-left text-sm shadow-sm dark:border-gray-800 dark:bg-gray-950",focusRing)}><span className="flex size-8 items-center justify-center rounded bg-indigo-600 p-2 text-xs font-medium text-white dark:bg-indigo-500">NN</span><span className="min-w-0 flex-1 truncate"><b className="block truncate text-sm font-medium text-gray-900 dark:text-gray-50">NCAA Next</b><small className="block text-xs text-gray-600 dark:text-gray-300">Dynasty Tracker</small></span><RiArrowDownSLine className="size-4 shrink-0 text-gray-500"/></button>
      <SideLinks/>
      <div className="mt-auto flex items-center gap-3 border-t border-gray-200 pt-4 dark:border-gray-800"><span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-gray-300 bg-white text-xs text-gray-700 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-300">AF</span><span className="min-w-0 flex-1"><b className="block truncate text-xs text-gray-900 dark:text-gray-50">Air Force Falcons</b><small className="text-xs text-gray-600 dark:text-gray-400">2026 Dynasty</small></span><RiMore2Fill className="size-4 text-gray-500"/></div>
    </aside></nav>
    <header className="sticky top-0 z-40 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-2 shadow-sm sm:px-4 lg:hidden dark:border-gray-800 dark:bg-gray-950"><span className="flex items-center gap-2 text-sm font-medium"><span className="grid size-8 place-items-center rounded bg-indigo-600 text-xs text-white">NN</span>NCAA Next</span><div className="flex items-center gap-1">
      <Drawer><DrawerTrigger asChild><Button variant="ghost" aria-label="Open sidebar" className="rounded-md p-2"><RiMenuLine className="size-5"/></Button></DrawerTrigger><DrawerContent className="sm:max-w-lg"><DrawerHeader><DrawerTitle>NCAA Next · Player Stats</DrawerTitle></DrawerHeader><DrawerBody><SideLinks mobile/></DrawerBody></DrawerContent></Drawer>
    </div></header>
    <main className="min-w-0 lg:pl-72"><div className="p-4 sm:px-6 sm:pb-10 sm:pt-10 lg:px-10 lg:pt-7">
      <div className="mb-7 flex items-start justify-between gap-4"><div><p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Players / Passing · 2026 season</p><h1 className="mt-2 text-2xl font-semibold tracking-tight text-gray-900 dark:text-gray-50">Player Passing Stats</h1><p className="mt-2 text-sm text-gray-600 dark:text-gray-400">Passing leaders from the current dynasty</p></div><Button variant="secondary" disabled title="Preview only">Options</Button></div>
      <section aria-labelledby="tr-passing-heading" className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-950"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 px-4 py-4 sm:px-6 dark:border-gray-800"><div><h2 id="tr-passing-heading" className="text-sm font-semibold text-gray-900 dark:text-gray-50">Passing leaders</h2><p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{view.rows.length} eligible players · fixture preview</p></div><span className="rounded-md bg-indigo-50 px-2 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-400">{view.filters.qualifier?"QUALIFIED":"2026 SEASON"}</span></div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-gray-200 px-4 py-3 sm:px-6 dark:border-gray-800"><button type="button" className="border-b-2 border-indigo-600 px-1 py-2 text-sm font-medium text-indigo-600 dark:border-indigo-500 dark:text-indigo-400" aria-current="page">Offense</button><button disabled type="button" className="px-1 py-2 text-sm text-gray-400" title="Preview only">Defense</button><button disabled type="button" className="px-1 py-2 text-sm text-gray-400" title="Preview only">Scoring</button><button disabled type="button" className="px-1 py-2 text-sm text-gray-400" title="Preview only">Special Teams</button></div>
        {filters}
        <TableRoot className="max-w-full"><Table className="min-w-[1220px]"><TableHead><TableRow><TableHeaderCell>RNK</TableHeaderCell><TableHeaderCell>#</TableHeaderCell><TableHeaderCell>PLAYER</TableHeaderCell><TableHeaderCell>POS</TableHeaderCell><TableHeaderCell>YR</TableHeaderCell><TableHeaderCell>G</TableHeaderCell>{view.columns.map((column)=><TableHeaderCell key={column.key} data-sort-key={column.key} tabIndex={0} aria-sort={view.filters.sort===column.key?(view.filters.direction==="asc"?"ascending":"descending"):"none"}><button type="button" data-sort-key={column.key} onClick={()=>view.sortBy(column.key)} onKeyDown={(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();view.sortBy(column.key);}}} className="font-semibold text-gray-700 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:text-gray-300 dark:hover:text-white">{column.label}{sortDirection(column.key)}</button></TableHeaderCell>)}</TableRow></TableHead><TableBody>{view.rows.map((row)=><TableRow key={row.uid} className="hover:bg-gray-50 dark:hover:bg-gray-900/60"><TableCell className="text-gray-500">{row.rank}</TableCell><TableCell className="text-gray-500">{row.jersey==null?"":`#${row.jersey}`}</TableCell><TableCell><div className="flex min-w-[210px] items-center gap-2.5"><img src={row.logo||undefined} alt="" className="size-8 shrink-0 object-contain"/><span className="min-w-0"><b className="block max-w-52 truncate text-sm font-medium text-gray-900 dark:text-gray-50">{row.playerName}</b><small className="block max-w-52 truncate text-xs text-gray-500 dark:text-gray-400">{row.teamName}</small></span></div></TableCell><TableCell>{row.position}</TableCell><TableCell>{row.classYear}</TableCell><TableCell>{displayStat(row.gp)}</TableCell>{view.columns.map((column)=><TableCell key={column.key} className="text-right font-mono tabular-nums text-gray-700 dark:text-gray-300">{displayStat(row.values[column.key])}</TableCell>)}</TableRow>)}</TableBody></Table></TableRoot>
        <div className="flex flex-wrap justify-between gap-2 border-t border-gray-200 px-4 py-3 text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400"><span>Showing {view.rows.length} of {view.data.meta.rowCount} passing players</span><span>{view.filters.qualifier?"14 attempts / completed game":"Qualifier off"}</span></div>
      </section>
    </div></main>
  </div>;
}

createRoot(document.getElementById("root")).render(<App/>);

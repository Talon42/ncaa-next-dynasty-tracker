import React, { useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Activity, Award, CalendarDays, ChevronsUpDown, CircleHelp, Home, Search, Shield, Trophy, Users, UserRound } from "lucide-react";
import { Button } from "./components/ui/button.tsx";
import { Input } from "./components/ui/input.tsx";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select.tsx";
import { Tabs, TabsList, TabsTrigger } from "./components/ui/tabs.tsx";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./components/ui/table.tsx";
import { Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarInset, SidebarTrigger } from "./components/ui/sidebar.tsx";
import { usePassingData } from "../../shared/use-passing-data.js";
import { displayStat } from "../../shared/display-stat.js";
import "./shadcn.css";

const navItems = [[Home,"Overview"],[CalendarDays,"Schedule"],[Shield,"Team"],[Activity,"Player Stats"],[Users,"Team Stats"],[UserRound,"Recruiting"],[Trophy,"Awards"],[Award,"Coaches"]];

function FilterSelect({ label, value, options, onChange }) {
  return <label className="grid min-w-32 gap-1.5 text-sm"><span className="text-muted-foreground">{label}</span><Select value={value} onValueChange={onChange}><SelectTrigger aria-label={label} className="w-full"><SelectValue/></SelectTrigger><SelectContent>{options.map(([optionValue, text]) => <SelectItem key={optionValue} value={optionValue}>{text}</SelectItem>)}</SelectContent></Select></label>;
}

function App() {
  const view = usePassingData();
  const theme = new URLSearchParams(location.search).get("theme") || "light";
  useEffect(() => { document.documentElement.dataset.theme = theme; document.documentElement.classList.toggle("dark",theme === "dark"); }, [theme]);
  return <SidebarProvider defaultOpen className="min-h-svh font-inter">
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="p-3"><button type="button" className="flex w-full items-center gap-3 rounded-md px-2 py-2 text-left hover:bg-sidebar-accent"><span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">N</span><span className="min-w-0 flex-1"><b className="block truncate text-sm">NCAA Next</b><small className="text-xs text-muted-foreground">Dynasty Tracker</small></span><ChevronsUpDown size={15}/></button></SidebarHeader>
      <SidebarContent>
        <SidebarGroup><SidebarGroupLabel>Dynasty</SidebarGroupLabel><SidebarGroupContent><SidebarMenu>{navItems.map(([Icon,label])=><SidebarMenuItem key={label}><SidebarMenuButton isActive={label === "Player Stats"} aria-current={label === "Player Stats" ? "page" : undefined} disabled={label !== "Player Stats"} tooltip={label !== "Player Stats" ? "Preview only" : label}><Icon/><span>{label}</span></SidebarMenuButton></SidebarMenuItem>)}</SidebarMenu></SidebarGroupContent></SidebarGroup>
        <SidebarGroup><SidebarGroupLabel>Search</SidebarGroupLabel><SidebarGroupContent><SidebarMenu><SidebarMenuItem><SidebarMenuButton disabled tooltip="Preview only"><Search/><span>Find players</span></SidebarMenuButton></SidebarMenuItem></SidebarMenu></SidebarGroupContent></SidebarGroup>
      </SidebarContent>
      <div className="m-3 flex items-center gap-2 rounded-md border border-sidebar-border p-2"><span className="grid size-8 place-items-center rounded-full bg-sidebar-accent text-xs">AF</span><span className="min-w-0 flex-1"><b className="block truncate text-xs">Air Force Falcons</b><small className="text-muted-foreground">2026 Dynasty</small></span><ChevronsUpDown size={14}/></div>
    </Sidebar>
    <SidebarInset className="min-w-0">
      <header className="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background px-4"><SidebarTrigger aria-label="Toggle sidebar"/><div className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">Player Stats <span>/</span><b className="font-medium text-foreground">Passing</b></div><label className="ml-auto hidden max-w-64 flex-1 items-center gap-2 rounded-md border bg-background px-3 sm:flex" title="Preview only: global search is not connected"><Search size={15} className="text-muted-foreground"/><Input aria-label="Global search" placeholder="Search players" disabled title="Preview only: global search is not connected" className="h-8 border-0 px-0 shadow-none focus-visible:ring-0"/></label><Button variant="ghost" size="icon" aria-label="Help" title="Preview only"><CircleHelp/></Button><span className="grid size-8 place-items-center rounded-full bg-muted text-xs">JD</span></header>
      <main className="mx-auto min-w-0 w-full max-w-screen-2xl space-y-5 p-4 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="text-xs text-muted-foreground">Dynasty / Players / Passing</div><h1 className="mt-2 text-2xl font-semibold tracking-tight">Player stats</h1><p className="mt-1 text-sm text-muted-foreground">Passing leaders for the 2026 season</p></div><Button variant="outline" disabled title="Preview only">Actions <ChevronsUpDown/></Button></div>
        <section className="overflow-hidden rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="text-base font-semibold">Passing statistics</h2><p className="text-sm text-muted-foreground">{view.rows.length} players · fixture snapshot · read only</p></div><Button variant="outline" size="sm" disabled title="Preview only">Columns</Button></div>
          <Tabs defaultValue="offense"><TabsList className="mx-4 mt-3"><TabsTrigger value="offense">Offense</TabsTrigger><TabsTrigger value="defense" disabled title="Preview only">Defense</TabsTrigger><TabsTrigger value="scoring" disabled title="Preview only">Scoring</TabsTrigger><TabsTrigger value="special" disabled title="Preview only">Special Teams</TabsTrigger></TabsList></Tabs>
          <div className="flex flex-wrap items-end gap-3 border-b p-4">
            <FilterSelect label="Season" value={view.filters.season} options={view.data.seasons.map((year)=>[String(year),String(year)])} onChange={(value)=>view.update("season",value)}/>
            <FilterSelect label="Conference" value={view.filters.conference} options={[["All","All conferences"],...view.conferences.map((c)=>[c,c])]} onChange={(value)=>{view.update("conference",value);view.update("team","All")}}/>
            <FilterSelect label="Team" value={view.filters.team} options={[["All","All teams"],...view.teams.map((team)=>[team.id,team.name])]} onChange={(value)=>{view.update("team",value);if(value!=="All")view.update("conference","All")}}/>
            <FilterSelect label="Position" value={view.filters.position} options={[["All","All positions"],...view.positions.map((position)=>[position,position])]} onChange={(value)=>view.update("position",value)}/>
            <label className="grid min-w-44 flex-1 gap-1.5 text-sm"><span className="text-muted-foreground">Player</span><span className="relative"><Search size={15} className="absolute left-3 top-2.5 text-muted-foreground"/><Input aria-label="Search player" placeholder="Name or PGID" className="pl-9" value={view.filters.search} onChange={(event)=>view.update("search",event.target.value)}/></span></label>
            <label className="mb-2 inline-flex items-center gap-2 whitespace-nowrap text-sm" title="Passing qualifier: 14 pass attempts per completed team game"><input type="checkbox" aria-label="Qualified leaders only" className="size-4 accent-primary" checked={view.filters.qualifier} onChange={(event)=>view.update("qualifier",event.target.checked)}/>Qualified</label>
            <Button variant="ghost" onClick={view.reset}>Reset</Button>
          </div>
          <Table className="min-w-[1180px]"><TableHeader><TableRow>{[<TableHead key="rank">RNK</TableHead>,<TableHead key="jersey">#</TableHead>,<TableHead key="player">PLAYER</TableHead>,<TableHead key="position">POS</TableHead>,<TableHead key="year">YR</TableHead>,<TableHead key="gp">G</TableHead>,...view.columns.map((column)=><TableHead key={column.key} className="text-right"><button type="button" data-sort-key={column.key} title={column.fullLabel} className="hover:text-primary focus-visible:outline-ring" onClick={()=>view.sortBy(column.key)}>{column.label}{view.filters.sort===column.key?(view.filters.direction==="asc"?" ↑":" ↓"):""}</button></TableHead>)]}</TableRow></TableHeader><TableBody>{view.rows.map((row)=><TableRow key={row.uid}><TableCell className="text-muted-foreground">{row.rank}</TableCell><TableCell className="text-muted-foreground">{row.jersey==null?"":`#${row.jersey}`}</TableCell><TableCell><div className="flex min-w-52 items-center gap-2"><img src={row.logo||undefined} alt="" className="size-8 shrink-0 rounded-full object-contain"/><span className="min-w-0"><b className="block truncate">{row.playerName}</b><small className="block truncate text-muted-foreground">{row.teamName}</small></span></div></TableCell><TableCell><span className="rounded-md bg-secondary px-2 py-1 text-xs">{row.position}</span></TableCell><TableCell>{row.classYear}</TableCell><TableCell>{displayStat(row.gp)}</TableCell>{view.columns.map((column)=><TableCell key={column.key} className="text-right tabular-nums">{displayStat(row.values[column.key])}</TableCell>)}</TableRow>)}</TableBody></Table>
          <div className="flex items-center justify-between border-t px-4 py-3 text-sm text-muted-foreground"><span>Showing <b className="text-foreground">{view.rows.length}</b> of {view.data.meta.rowCount} players</span><span>{view.filters.qualifier?"14 ATT / team game":"Qualified leaders off"}</span></div>
        </section>
        <div className="text-xs text-muted-foreground">2026 · Week 6 source fixture <span className="ml-2 rounded bg-muted px-2 py-0.5">Preview only</span></div>
      </main>
    </SidebarInset>
  </SidebarProvider>;
}
createRoot(document.getElementById("root")).render(<App/>);

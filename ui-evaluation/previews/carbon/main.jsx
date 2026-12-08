import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { breakpoints } from "@carbon/layout";
import { Button, Checkbox, Column, Content, DataTable, Grid, Header, HeaderContainer, HeaderGlobalAction, HeaderGlobalBar, HeaderMenuButton, HeaderName, Select, SelectItem, SideNav, SideNavItems, SideNavLink, Table, TableBody, TableCell, TableContainer, TableHead, TableHeader, TableRow, Tabs, TabList, Tab, Tag, TextInput, Theme, Tile, Tooltip } from "@carbon/react";
import { Calendar, ChartLine, Home, Notification, Search, Settings, Trophy, User, UserMultiple } from "@carbon/icons-react";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";
import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-sans/700.css";
import "./carbon.scss";
import "./carbon.css";

const nav = [[Home,"Overview"],[Calendar,"Schedule"],[User,"Teams"],[ChartLine,"Player Stats"],[UserMultiple,"Team Stats"],[UserMultiple,"Recruiting"],[Trophy,"Awards"]];
const desktopShellQuery = `(min-width: ${breakpoints.lg.width})`;

function App() {
  const view = usePassingData();
  const [isDesktopShell, setIsDesktopShell] = useState(() => window.matchMedia(desktopShellQuery).matches);
  const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "g100" : "white";
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => {
    const desktopShell = window.matchMedia(desktopShellQuery);
    const updateDesktopShell = () => setIsDesktopShell(desktopShell.matches);
    desktopShell.addEventListener("change", updateDesktopShell);
    return () => desktopShell.removeEventListener("change", updateDesktopShell);
  }, []);
  const headers = [
    { key:"rank", header:"RNK" },{ key:"jersey", header:"#" },{ key:"player", header:"PLAYER" },
    { key:"position", header:"POS" },{ key:"classYear", header:"YR" },{ key:"gp", header:"G" },
    ...view.columns.map((column)=>({key:column.key,header:column.label,isSortable:true})),
  ];
  const rows = view.rows.map((row)=>({ id:row.uid, ...row, cells:undefined }));
  const rowsForCarbon = rows.map((row)=>({ id:row.id, rank:row.rank, jersey:row.jersey==null?"":`#${row.jersey}`, player:row.playerName, position:row.position, classYear:row.classYear, gp:row.gp, ...row.values, logo:row.logo, teamName:row.teamName, playerName:row.playerName, values:row.values }));
  const onHeaderClick = (event,key) => key && event.currentTarget && view.sortBy(key);

  return <Theme theme={theme}><HeaderContainer key={isDesktopShell ? "desktop-shell" : "responsive-shell"} isSideNavExpanded={isDesktopShell} render={({isSideNavExpanded,onClickSideNavExpand})=><div className="carbon-app">
    <Header aria-label="NCAA Next">
      <HeaderMenuButton aria-label={isSideNavExpanded ? "Close menu" : "Open menu"} isActive={isSideNavExpanded} isCollapsible onClick={onClickSideNavExpand}/>
      <HeaderName href="#" prefix="NCAA Next" onClick={(event)=>event.preventDefault()}>Dynasty Tracker</HeaderName>
      <HeaderGlobalBar><Tooltip label="Search preview only"><HeaderGlobalAction aria-label="Search" disabled><Search/></HeaderGlobalAction></Tooltip><Tooltip label="Notifications preview only"><HeaderGlobalAction aria-label="Notifications" disabled><Notification/></HeaderGlobalAction></Tooltip><HeaderGlobalAction aria-label="Profile preview only" disabled><User/></HeaderGlobalAction></HeaderGlobalBar>
    </Header>
    <SideNav id="carbon-nav" aria-label="Primary navigation" expanded={isSideNavExpanded} isPersistent>
      <SideNavItems>{nav.map(([Icon,label])=><SideNavLink key={label} href="#" isActive={label==="Player Stats"} aria-current={label==="Player Stats"?"page":undefined} aria-disabled={label!=="Player Stats"||undefined} tabIndex={label==="Player Stats"?undefined:-1} onClick={(event)=>event.preventDefault()} renderIcon={Icon}>{label}</SideNavLink>)}<div className="carbon-nav-section">Search</div><SideNavLink href="#" aria-disabled="true" tabIndex={-1} onClick={(event)=>event.preventDefault()} renderIcon={Search}>Find players</SideNavLink></SideNavItems>
      <div className="carbon-sidebar-user"><Tag type="gray" size="sm">AF</Tag><div><b>Air Force Falcons</b><small>2026 Dynasty</small></div></div>
    </SideNav>
    <Content className="carbon-content">
      <Grid fullWidth className="carbon-page">
        <Column sm={4} md={8} lg={16}><div className="carbon-breadcrumb">Players <span>/</span> Passing · 2026 Season</div><div className="carbon-title-row"><div><h1>Player Passing Stats</h1><p>Passing leaders for the current dynasty</p></div><Button kind="tertiary" renderIcon={Settings} disabled title="Preview only">Actions</Button></div></Column>
        <Column sm={4} md={8} lg={16}><Tile className="carbon-stat-card"><div className="carbon-card-heading"><div><h2>Passing leaders</h2><p>{view.rows.length} players · read-only fixture preview</p></div><span>PREVIEW</span></div>
          <Tabs><TabList aria-label="Player stats categories"><Tab>Offense</Tab><Tab disabled>Defense</Tab><Tab disabled>Scoring</Tab><Tab disabled>Special Teams</Tab></TabList></Tabs>
          <div className="carbon-filters">
            <label><span>Season</span><Select id="carbon-season" aria-label="Season" labelText="" value={view.filters.season} onChange={(e)=>view.update("season",e.target.value)}>{view.data.seasons.map((year)=><SelectItem key={year} value={String(year)} text={String(year)}/>)}</Select></label>
            <label><span>Conference</span><Select id="carbon-conference" aria-label="Conference" labelText="" value={view.filters.conference} onChange={(e)=>{view.update("conference",e.target.value);view.update("team","All");}}><SelectItem value="All" text="All conferences"/>{view.conferences.map((item)=><SelectItem key={item} value={item} text={item}/>)}</Select></label>
            <label><span>Team</span><Select id="carbon-team" aria-label="Team" labelText="" value={view.filters.team} onChange={(e)=>{view.update("team",e.target.value);if(e.target.value!=="All")view.update("conference","All");}}><SelectItem value="All" text="All teams"/>{view.teams.map((team)=><SelectItem key={team.id} value={team.id} text={team.name}/>)}</Select></label>
            <label><span>Position</span><Select id="carbon-position" aria-label="Position" labelText="" value={view.filters.position} onChange={(e)=>view.update("position",e.target.value)}><SelectItem value="All" text="All positions"/>{view.positions.map((item)=><SelectItem key={item} value={item} text={item}/>)}</Select></label>
            <TextInput id="carbon-player" aria-label="Search player" labelText="Player" placeholder="Name or PGID" value={view.filters.search} onChange={(e)=>view.update("search",e.target.value)}/>
            <Checkbox id="carbon-qualified" aria-label="Qualified leaders only" labelText="Qualified" checked={view.filters.qualifier} onChange={(e)=>view.update("qualifier",e.target.checked)}/>
            <Button kind="secondary" onClick={view.reset}>Reset</Button>
          </div>
          <div className="carbon-table-scroll"><DataTable rows={rowsForCarbon} headers={headers} isSortable>{({rows:displayRows,headers:displayHeaders,getTableProps,getHeaderProps,getRowProps})=><TableContainer title="Passing player statistics" description="Production-formatted player and team totals"><Table {...getTableProps()} size="md"><TableHead><TableRow>{displayHeaders.map((header)=>{const stat=view.columns.find((col)=>col.key===header.key);const active=stat&&view.filters.sort===stat.key;const {key:headerKey,...headerProps}=getHeaderProps({header,isSortable:Boolean(stat)});return <TableHeader key={headerKey??header.key} {...headerProps} data-sort-key={stat?.key} isSortable={Boolean(stat)} isSortHeader={Boolean(active)} sortDirection={active?(view.filters.direction==="asc"?"ASC":"DESC"):"NONE"} onClick={(event)=>onHeaderClick(event,stat?.key)}>{header.header}</TableHeader>;})}</TableRow></TableHead><TableBody>{displayRows.map((row)=>{const data=rowsForCarbon.find((candidate)=>candidate.id===row.id);const {key:rowKey,...rowProps}=getRowProps({row});return <TableRow key={rowKey??row.id} {...rowProps}>{headers.map((header)=>{let value=data[header.key];if(header.key==="player")value=<div className="carbon-player-cell"><img src={data.logo||undefined} alt=""/><span><b>{data.playerName}</b><small>{data.teamName}</small></span></div>;if(header.key==="rank")value=data.rank;if(header.key==="gp")value=displayStat(data.gp);if(view.columns.some((column)=>column.key===header.key))value=displayStat(data.values[header.key]);return <TableCell key={header.key} className={view.columns.some((column)=>column.key===header.key)?"carbon-number":undefined}>{value}</TableCell>;})}</TableRow>;})}</TableBody></Table></TableContainer>}</DataTable></div>
          <div className="carbon-footer">Showing {view.rows.length} of {view.data.meta.rowCount} eligible passing rows · {view.filters.qualifier?"14 attempts per completed game":"qualifier off"}</div>
        </Tile></Column>
      </Grid>
    </Content>
  </div>}/></Theme>;
}

createRoot(document.getElementById("root")).render(<App/>);

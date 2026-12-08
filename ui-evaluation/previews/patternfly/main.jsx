import React, { useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Avatar, Brand, Button, Checkbox, FormSelect, FormSelectOption, Masthead, MastheadBrand, MastheadContent, MastheadMain, MastheadToggle, Nav, NavItem, NavList, Page, PageSection, PageSidebar, PageSidebarBody, PageToggleButton, SearchInput, Toolbar, ToolbarContent, ToolbarGroup, ToolbarItem, Title } from "@patternfly/react-core";
import { Table, Thead, Tbody, Tr, Th, Td } from "@patternfly/react-table";
import BarsIcon from "@patternfly/react-icons/dist/esm/icons/bars-icon";
import CalendarAltIcon from "@patternfly/react-icons/dist/esm/icons/calendar-alt-icon";
import HomeIcon from "@patternfly/react-icons/dist/esm/icons/home-icon";
import UsersIcon from "@patternfly/react-icons/dist/esm/icons/users-icon";
import SearchIcon from "@patternfly/react-icons/dist/esm/icons/search-icon";
import TrophyIcon from "@patternfly/react-icons/dist/esm/icons/trophy-icon";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";
import "@patternfly/patternfly/patternfly.css";
import "./patternfly.css";

const navigation = [[HomeIcon,"Dashboard"],[CalendarAltIcon,"Schedule"],[UsersIcon,"Teams"],[TrophyIcon,"Player Stats"],[UsersIcon,"Team Stats"],[UsersIcon,"Recruiting"],[TrophyIcon,"Awards"]];

function Filter({ label, value, options, onChange }) {
  return <ToolbarItem className="pf-filter"><label htmlFor={`pf-${label.toLowerCase()}`}>{label}</label><FormSelect id={`pf-${label.toLowerCase()}`} aria-label={label} value={value} onChange={(_event,next) => onChange(next)}>{options.map(([key,text])=><FormSelectOption key={key} value={key} label={text}/>)}</FormSelect>;</ToolbarItem>;
}

function App() {
  const view = usePassingData();
  const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
  useEffect(() => { document.documentElement.classList.toggle("pf-v6-theme-dark", theme === "dark"); }, [theme]);
  const statStart = 6;
  const stats = useMemo(() => view.columns.map((column,index) => ({ column, index: statStart + index })), [view.columns]);

  const toolbar = <Toolbar id="pf-filter-toolbar"><ToolbarContent><ToolbarGroup className="pf-filter-group" alignItems={{ default: "alignItemsFlexEnd" }}>
    <Filter label="Season" value={view.filters.season} options={view.data.seasons.map((year)=>[String(year),String(year)])} onChange={(value)=>view.update("season",value)}/>
    <Filter label="Conference" value={view.filters.conference} options={[["All","All conferences"],...view.conferences.map((item)=>[item,item])]} onChange={(value)=>{view.update("conference",value);view.update("team","All");}}/>
    <Filter label="Team" value={view.filters.team} options={[["All","All teams"],...view.teams.map((team)=>[team.id,team.name])]} onChange={(value)=>{view.update("team",value);if(value!=="All")view.update("conference","All");}}/>
    <Filter label="Position" value={view.filters.position} options={[["All","All positions"],...view.positions.map((item)=>[item,item])]} onChange={(value)=>view.update("position",value)}/>
    <ToolbarItem className="pf-player-search"><label htmlFor="pf-player-search">Player</label><SearchInput id="pf-player-search" aria-label="Search player" placeholder="Name or PGID" value={view.filters.search} onChange={(_event,value)=>view.update("search",value)} onClear={()=>view.update("search","")}/></ToolbarItem>
    <ToolbarItem><Checkbox id="pf-qualified" aria-label="Qualified leaders only" label="Qualified" isChecked={view.filters.qualifier} onChange={(_event,checked)=>view.update("qualifier",checked)}/></ToolbarItem>
    <ToolbarItem><Button variant="secondary" onClick={view.reset}>Reset</Button></ToolbarItem>
  </ToolbarGroup></ToolbarContent></Toolbar>;

  const brand = <Brand src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 42 42'%3E%3Crect width='42' height='42' rx='4' fill='%23006b9f'/%3E%3Ctext x='21' y='29' text-anchor='middle' font-size='25' font-family='Arial' font-weight='700' fill='white'%3EN%3C/text%3E%3C/svg%3E" alt="NCAA Next" heights={{ default: "36px" }}/>;
  const masthead = <Masthead><MastheadMain><MastheadToggle><PageToggleButton isHamburgerButton aria-label="Global navigation" icon={<BarsIcon/>}/></MastheadToggle><MastheadBrand><a href="#" onClick={(event)=>event.preventDefault()} aria-label="NCAA Next home">{brand}</a></MastheadBrand></MastheadMain><MastheadContent><Toolbar><ToolbarContent><ToolbarItem><span>2026 Dynasty</span></ToolbarItem><ToolbarItem><Avatar alt="JD" initials="JD" size="md"/></ToolbarItem></ToolbarContent></Toolbar></MastheadContent></Masthead>;
  const sidebar = <PageSidebar><PageSidebarBody><Nav aria-label="Primary navigation"><NavList>{navigation.map(([Icon,label],index)=><NavItem key={label} itemId={index} isActive={label==="Player Stats"} aria-current={label==="Player Stats"?"page":undefined} aria-disabled={label!=="Player Stats"||undefined} tabIndex={label==="Player Stats"?undefined:-1}><span className="pf-nav-label"><Icon/>{label}</span></NavItem>)}</NavList></Nav><div className="pf-nav-caption">Search</div><Nav><NavList><NavItem aria-disabled="true" tabIndex={-1}><span className="pf-nav-label"><SearchIcon/>Find players</span></NavItem></NavList></Nav></PageSidebarBody><div className="pf-sidebar-user"><Avatar alt="AF" initials="AF" size="md"/><span><b>Air Force Falcons</b><small>2026 Dynasty</small></span></div></PageSidebar>;

  return <Page className="pf-eval" masthead={masthead} sidebar={sidebar} isManagedSidebar mainContainerId="pf-main-content">
    <PageSection className="pf-heading"><div><div className="pf-eyebrow">PLAYERS / PASSING · 2026 SEASON</div><Title headingLevel="h1" size="2xl">Player Passing Stats</Title><p>Passing leaders for the current dynasty</p></div><Button variant="secondary" isDisabled title="Preview only">Actions</Button></PageSection>
    <PageSection className="pf-card" aria-labelledby="pf-table-title"><div className="pf-card-heading"><div><Title headingLevel="h2" size="lg" id="pf-table-title">Passing leaders</Title><p>{view.rows.length} players · read-only fixture preview</p></div><span className="pf-readonly">PREVIEW</span></div>
      <div className="pf-categories"><Button variant="primary">Offense</Button><Button variant="link" isDisabled title="Preview only">Defense</Button><Button variant="link" isDisabled title="Preview only">Scoring</Button><Button variant="link" isDisabled title="Preview only">Special Teams</Button><span>Passing</span></div>
      {toolbar}
      <div className="pf-table-scroll"><Table aria-label="Passing player statistics" variant="compact" isStickyHeader><Thead noWrap><Tr><Th>RNK</Th><Th>#</Th><Th>PLAYER</Th><Th>POS</Th><Th>YR</Th><Th>G</Th>{stats.map(({column,index})=>{const active=view.filters.sort===column.key;const direction=active?view.filters.direction:"none";return <Th key={column.key} data-sort-key={column.key} sort={{sortBy:{index:stats.find(({column:activeColumn})=>activeColumn.key===view.filters.sort)?.index,direction:view.filters.direction,defaultDirection:"desc"},columnIndex:index,onSort:()=>view.sortBy(column.key)}} aria-label={`Sort by ${column.label}`}>{column.label}</Th>;})}</Tr></Thead><Tbody>{view.rows.map((row)=><Tr key={row.uid}><Td>{row.rank}</Td><Td>{row.jersey==null?"":`#${row.jersey}`}</Td><Td><div className="pf-player-cell"><img src={row.logo||undefined} alt=""/><span><b>{row.playerName}</b><small>{row.teamName}</small></span></div></Td><Td>{row.position}</Td><Td>{row.classYear}</Td><Td>{displayStat(row.gp)}</Td>{view.columns.map((column)=><Td key={column.key} className="pf-num">{displayStat(row.values[column.key])}</Td>)}</Tr>)}</Tbody></Table></div>
      <div className="pf-footer">Showing {view.rows.length} of {view.data.meta.rowCount} eligible passing rows<span>{view.filters.qualifier?"14 attempts per completed game":"Qualifier off"}</span></div>
    </PageSection>
  </Page>;
}

createRoot(document.getElementById("root")).render(<App/>);

import React from "react";
import { createRoot } from "react-dom/client";
import { ThemeProvider, CssBaseline, Box, AppBar, Toolbar, Drawer, List, ListItemButton, ListItemIcon, ListItemText, Typography, Container, Stack, Card, Table, TableHead, TableRow, TableCell, TableBody, TableContainer, TableSortLabel, TextField, FormControl, InputLabel, Select, MenuItem, Checkbox, FormControlLabel, Button } from "@mui/material";
import { DashboardOutlined, GroupOutlined, BarChartOutlined, SettingsOutlined, SearchOutlined } from "@mui/icons-material";
import { createTheme } from "./theme/create-theme.ts";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";
import "@fontsource-variable/dm-sans";
import "@fontsource/barlow/400.css";

const theme = createTheme();
function App() {
  const view = usePassingData();
  const meta = [{ key:"rank", label:"RNK" },{ key:"jersey",label:"#" },{ key:"playerName",label:"PLAYER" },{ key:"position",label:"POS" },{ key:"classYear",label:"YR" },{ key:"gp",label:"G" }];
  const columns = [...meta, ...view.columns.map((c) => ({key:c.key,label:c.label,fullLabel:c.fullLabel,stat:true}))];
  const sort = (key) => <TableSortLabel active={view.filters.sort===key} direction={view.filters.sort===key?view.filters.direction:"asc"} onClick={()=>view.sortBy(key)}>{columns.find((c)=>c.key===key)?.label}</TableSortLabel>;
  const statCell = (row,key) => key==="rank" ? row.rank : key==="jersey" ? (row.jersey==null?"":`#${row.jersey}`) : key==="playerName" ? <Stack direction="row" spacing={1.5} alignItems="center"><Box component="img" src={row.logo} alt="" sx={{width:28,height:28,objectFit:"contain"}}/><Box><Typography variant="subtitle2">{row.playerName}</Typography><Typography variant="caption" color="text.secondary">{row.teamName}</Typography></Box></Stack> : key==="position"?row.position : key==="classYear"?row.classYear : key==="gp"?displayStat(row.gp):displayStat(row.values[key]);
  return <ThemeProvider theme={theme}><CssBaseline/><Box sx={{display:"flex",minHeight:"100vh"}}>
    <Drawer variant="permanent" sx={{width:260,flexShrink:0,display:{xs:"none",lg:"block"},"& .MuiDrawer-paper":{width:260,boxSizing:"border-box",border:0,px:2.5}}}>
      <Stack sx={{py:3,px:1}} spacing={2}><Typography variant="h6" color="primary">NCAA Next</Typography><Button variant="outlined" fullWidth sx={{justifyContent:"flex-start",textTransform:"none",borderRadius:1.5}}>Air Force Dynasty <span style={{marginLeft:"auto"}}>⌄</span></Button></Stack>
      <Typography variant="overline" color="text.secondary" sx={{px:1.5}}>Overview</Typography><List dense>{[[DashboardOutlined,"Dashboard"],[GroupOutlined,"Player Stats"],[BarChartOutlined,"Team Stats"],[SettingsOutlined,"Settings"]].map(([Icon,label],i)=><ListItemButton key={label} selected={i===1} disabled={i!==1} sx={{borderRadius:1.5,mb:.5}}><ListItemIcon sx={{minWidth:38}}><Icon fontSize="small"/></ListItemIcon><ListItemText primary={label}/></ListItemButton>)}</List>
    </Drawer>
    <Box sx={{flex:1,minWidth:0}}><AppBar position="sticky" color="inherit" elevation={0} sx={{borderBottom:1,borderColor:"divider"}}><Toolbar><SearchOutlined color="action"/><Typography sx={{ml:1.5,mr:"auto"}} color="text.secondary">Search...</Typography><Button disabled>Notifications</Button></Toolbar></AppBar>
      <Container maxWidth="xl" sx={{py:{xs:3,md:5}}}><Stack direction={{xs:"column",sm:"row"}} alignItems={{sm:"center"}} spacing={2} sx={{mb:3}}><Box sx={{flex:1}}><Typography variant="h4">Player Passing Stats</Typography><Typography color="text.secondary">Passing leaders for the {view.data.meta.season} season</Typography></Box><Button variant="contained" disabled title="Preview only">Actions</Button></Stack>
        <Card><Stack direction={{xs:"column",md:"row"}} spacing={1.5} sx={{p:2,alignItems:{md:"center"},flexWrap:"wrap"}}>
          <FormControl size="small" sx={{minWidth:130}}><InputLabel>Season</InputLabel><Select label="Season" value={view.filters.season} onChange={(e)=>view.update("season",e.target.value)}>{view.data.seasons.map((y)=><MenuItem key={y} value={String(y)}>{y}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" sx={{minWidth:180}}><InputLabel>Conference</InputLabel><Select label="Conference" value={view.filters.conference} onChange={(e)=>{view.update("conference",e.target.value);view.update("team","All")}}><MenuItem value="All">All conferences</MenuItem>{view.conferences.map(x=><MenuItem key={x} value={x}>{x}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" sx={{minWidth:170}}><InputLabel>Team</InputLabel><Select label="Team" value={view.filters.team} onChange={(e)=>{view.update("team",e.target.value);if(e.target.value!=="All")view.update("conference","All")}}><MenuItem value="All">All teams</MenuItem>{view.teams.map(x=><MenuItem key={x.id} value={x.id}>{x.name}</MenuItem>)}</Select></FormControl>
          <FormControl size="small" sx={{minWidth:130}}><InputLabel>Position</InputLabel><Select label="Position" value={view.filters.position} onChange={(e)=>view.update("position",e.target.value)}><MenuItem value="All">All</MenuItem>{view.positions.map(x=><MenuItem key={x} value={x}>{x}</MenuItem>)}</Select></FormControl>
          <TextField size="small" label="Player" placeholder="Name or PGID" value={view.filters.search} onChange={(e)=>view.update("search",e.target.value)} sx={{minWidth:180}}/><FormControlLabel control={<Checkbox size="small" checked={view.filters.qualifier} onChange={(e)=>view.update("qualifier",e.target.checked)}/>} label="Qualified"/><Button onClick={view.reset}>Reset</Button>
        </Stack><Typography variant="caption" color="text.secondary" sx={{px:2,pb:1,display:"block"}}>{view.rows.length} player rows · fixture preview · read only</Typography>
          <TableContainer sx={{maxHeight:"calc(100vh - 350px)"}}><Table stickyHeader size="small" sx={{minWidth:1180}}><TableHead><TableRow>{columns.map((c)=><TableCell key={c.key} align={c.stat?"right":"left"} title={c.fullLabel}>{sort(c.key)}</TableCell>)}</TableRow></TableHead><TableBody>{view.rows.map((row)=><TableRow hover key={row.uid}>{columns.map((c)=><TableCell key={c.key} align={c.stat?"right":"left"}>{statCell(row,c.key)}</TableCell>)}</TableRow>)}</TableBody></Table></TableContainer>
        </Card>
      </Container>
    </Box>
  </Box></ThemeProvider>;
}
createRoot(document.getElementById("root")).render(<App/>);

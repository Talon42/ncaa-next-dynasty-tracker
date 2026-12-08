import React, { useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Avatar, Button, Checkbox, ConfigProvider, Input, Layout, Menu, Select, Table, Typography } from "antd";
import { LineChartOutlined, AppstoreOutlined, CalendarOutlined, DownOutlined, HomeOutlined, SearchOutlined, SettingOutlined, TeamOutlined, TrophyOutlined, UserOutlined } from "@ant-design/icons";
import { displayStat } from "../../shared/display-stat.js";
import { usePassingData } from "../../shared/use-passing-data.js";
import "@fontsource/lato/400.css";
import "@fontsource/lato/700.css";
import "@fontsource/montserrat/400.css";
import "@fontsource/montserrat/500.css";
import "@fontsource/montserrat/600.css";
import "@fontsource/montserrat/700.css";
import "./lightence.less";
import "./lightence.css";

const navItems = [
  { key: "overview", icon: <HomeOutlined />, label: "Dashboard" },
  { key: "schedule", icon: <CalendarOutlined />, label: "Schedule" },
  { key: "teams", icon: <TeamOutlined />, label: "Teams" },
  { key: "players", icon: <UserOutlined />, label: "Player Stats" },
  { key: "team-stats", icon: <LineChartOutlined />, label: "Team Stats" },
  { key: "recruiting", icon: <AppstoreOutlined />, label: "Recruiting" },
  { key: "awards", icon: <TrophyOutlined />, label: "Awards" },
];

function Filter({ label, value, options, onChange }) {
  return <label className="le-filter">{label}<Select aria-label={label} value={value} onChange={onChange} options={options.map(([optionValue, text]) => ({ value: optionValue, label: text }))} showSearch optionFilterProp="label" /></label>;
}

function App() {
  const view = usePassingData();
  const theme = new URLSearchParams(location.search).get("theme") === "dark" ? "dark" : "light";
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);

  const columns = useMemo(() => {
    const metadata = [
      { title: "RNK", dataIndex: "rank", key: "rank", width: 64, render: (value) => <span className="le-muted">{value}</span> },
      { title: "#", dataIndex: "jersey", key: "jersey", width: 56, render: (value) => value == null ? "" : `#${value}` },
      { title: "PLAYER", key: "player", width: 220, render: (_, row) => <div className="le-player"><img src={row.logo || undefined} alt=""/><span><b>{row.playerName}</b><small>{row.teamName}</small></span></div> },
      { title: "POS", dataIndex: "position", key: "position", width: 72 },
      { title: "YR", dataIndex: "classYear", key: "classYear", width: 68 },
      { title: "G", dataIndex: "gp", key: "gp", width: 58, render: (_, row) => displayStat(row.gp) },
    ];
    const stats = view.columns.map((column) => ({
      title: <Button type="text" size="small" aria-label={`Sort by ${column.label}`} title={column.fullLabel} data-sort-key={column.key} onClick={() => view.sortBy(column.key)}>{column.label}{view.filters.sort === column.key ? (view.filters.direction === "asc" ? " \u2191" : " \u2193") : ""}</Button>,
      key: column.key,
      width: 86,
      align: "right",
      render: (_, row) => displayStat(row.values[column.key]),
    }));
    return [...metadata, ...stats];
  }, [view.columns, view.filters.sort, view.filters.direction, view.sortBy]);

  return <ConfigProvider componentSize="middle"><div className={`le-app le-${theme}`}>
    <Layout className="le-layout">
      <Layout.Sider className="le-sider" width={260} breakpoint="lg" collapsedWidth={0}>
        <div className="le-brand"><div className="le-brand-mark">N</div><div><strong>NCAA Next</strong><small>Dynasty Tracker</small></div></div>
        <div className="le-sidebar-caption">MAIN MENU</div>
        <Menu mode="inline" theme="dark" selectedKeys={["players"]} items={navItems.map((item) => ({ ...item, disabled: item.key !== "players", title: item.key !== "players" ? "Preview only" : undefined, label: item.key === "players" ? <span aria-current="page">{item.label}</span> : item.label }))}/>
        <div className="le-sidebar-footer"><Avatar size={38}>AF</Avatar><span><b>Air Force Falcons</b><small>2026 Dynasty</small></span><DownOutlined /></div>
      </Layout.Sider>
      <Layout className="le-main">
        <Layout.Header className="le-header">
          <div className="le-breadcrumb">Player Stats <span>/</span> <b>Passing</b></div>
          <div className="le-header-right"><Input aria-label="Header search preview only" prefix={<SearchOutlined />} placeholder="Search" disabled/><Avatar size={38}>JD</Avatar></div>
        </Layout.Header>
        <Layout.Content className="le-content">
          <div className="le-page-heading"><div><Typography.Text className="le-eyebrow">2026 SEASON · NCAA</Typography.Text><Typography.Title level={2}>Player Passing Stats</Typography.Title><Typography.Text type="secondary">Passing leaders for the 2026 season</Typography.Text></div><Button disabled title="Preview only" icon={<SettingOutlined />}>Actions</Button></div>
          <section className="le-card">
            <div className="le-card-heading"><div><Typography.Title level={4}>Passing statistics</Typography.Title><Typography.Text type="secondary">{view.rows.length} player rows · fixture preview</Typography.Text></div><span className="le-status">READ ONLY</span></div>
            <div className="le-tabs"><Button type="primary">Offense</Button><Button disabled title="Preview only">Defense</Button><Button disabled title="Preview only">Scoring</Button><Button disabled title="Preview only">Special Teams</Button></div>
            <div className="le-filters">
              <Filter label="Season" value={view.filters.season} options={view.data.seasons.map((year) => [String(year), String(year)])} onChange={(value) => view.update("season", value)}/>
              <Filter label="Conference" value={view.filters.conference} options={[["All","All conferences"], ...view.conferences.map((conference) => [conference, conference])]} onChange={(value) => { view.update("conference", value); view.update("team", "All"); }}/>
              <Filter label="Team" value={view.filters.team} options={[["All","All teams"], ...view.teams.map((team) => [team.id, team.name])]} onChange={(value) => { view.update("team", value); if (value !== "All") view.update("conference", "All"); }}/>
              <Filter label="Position" value={view.filters.position} options={[["All","All positions"], ...view.positions.map((position) => [position, position])]} onChange={(value) => view.update("position", value)}/>
              <label className="le-filter le-search">Player<Input aria-label="Search player" placeholder="Name or PGID" value={view.filters.search} onChange={(event) => view.update("search", event.target.value)}/></label>
              <Checkbox aria-label="Qualified leaders only" checked={view.filters.qualifier} onChange={(event) => view.update("qualifier", event.target.checked)}>Qualified</Checkbox>
              <Button onClick={view.reset}>Reset</Button>
            </div>
            <Table className="le-table" rowKey="uid" columns={columns} dataSource={view.rows} pagination={false} scroll={{ x: 1180 }} size="middle"/>
          </section>
        </Layout.Content>
      </Layout>
    </Layout>
  </div></ConfigProvider>;
}

createRoot(document.getElementById("root")).render(<App/>);

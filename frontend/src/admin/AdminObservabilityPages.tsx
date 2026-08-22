import { Activity, BarChart3, Bug, CheckCircle2, CircleSlash2, Eye, FileWarning, Globe2, RefreshCw, Server, Users } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminRequest } from './api';
import { useAdminAuth } from './AdminAuth';

interface AnalyticsSummary {
  configured:boolean; connected:boolean; reason?:string; activeUsers:number; sessions:number; pageViews:number; events:number;
  channels:Array<{name:string;sessions:number}>; pages:Array<{path:string;views:number}>; fetchedAt?:string;
}

export function AdminAnalyticsPage(){
  const query=useQuery({queryKey:['admin-analytics'],queryFn:()=>adminRequest<AnalyticsSummary>('/analytics'),refetchInterval:5*60_000});
  const data=query.data;
  return <><div className="admin-page-head"><div><span className="kicker">GA4 REPORTING</span><h1>Google Analytics</h1><p>Real seven-day website activity from the Google Analytics Data API.</p></div><button className="secondary-admin-button" onClick={()=>void query.refetch()} disabled={query.isFetching}><RefreshCw className={query.isFetching?'spin':''}/>Refresh</button></div>
    {data&&!data.connected&&<div className="policy-warning"><FileWarning/><div><b>{data.configured?'Analytics connection needs attention':'Analytics reporting is not configured'}</b><span>{data.reason}</span></div></div>}
    {query.isError&&<div className="admin-error">{query.error.message}</div>}
    <div className="metric-grid"><Metric icon={Users} label="Active users" value={data?.activeUsers??'—'}/><Metric icon={Activity} label="Sessions" value={data?.sessions??'—'}/><Metric icon={Eye} label="Page views" value={data?.pageViews??'—'}/><Metric icon={BarChart3} label="Events" value={data?.events??'—'}/></div>
    <div className="dashboard-grid"><ReportList title="Traffic channels" empty="No channel data returned." rows={data?.channels.map(item=>[item.name,String(item.sessions)])??[]}/><ReportList title="Top pages" empty="No page data returned." rows={data?.pages.map(item=>[item.path,String(item.views)])??[]}/></div>
    {data?.fetchedAt&&<p className="report-footnote">Cached for five minutes · Last fetched {new Date(data.fetchedAt).toLocaleString()}</p>}
  </>;
}

interface WebsiteError {
  _id:string;source:'client'|'server'|'provider';name:string;message:string;stack?:string;route:string;release:string;userAgent?:string;requestId?:string;
  status:'open'|'resolved'|'ignored';occurrences:number;firstSeenAt:string;lastSeenAt:string;
}
interface ErrorResponse {summary:{open:number;resolved:number;ignored:number;client:number;server:number;provider:number};items:WebsiteError[]}

export function AdminErrorsPage(){
  const auth=useAdminAuth();const client=useQueryClient();
  const query=useQuery({queryKey:['website-errors'],queryFn:()=>adminRequest<ErrorResponse>('/errors'),refetchInterval:60_000});
  const mutation=useMutation({mutationFn:({id,status}:{id:string;status:WebsiteError['status']})=>adminRequest<WebsiteError>(`/errors/${id}`,{method:'PATCH',body:JSON.stringify({status})},auth.csrfToken),onSuccess:()=>client.invalidateQueries({queryKey:['website-errors']})});
  const data=query.data;
  return <><div className="admin-page-head"><div><span className="kicker">WEBSITE CRASH CENTER</span><h1>Website errors</h1><p>Grouped browser, API, and provider failures with no Android Crashlytics dependency.</p></div><span className="last-updated"><Activity/>Refreshes every minute</span></div>
    <div className="metric-grid"><Metric icon={Bug} label="Open" value={data?.summary.open??'—'}/><Metric icon={Globe2} label="Browser" value={data?.summary.client??'—'}/><Metric icon={Server} label="Server" value={data?.summary.server??'—'}/><Metric icon={CircleSlash2} label="Provider" value={data?.summary.provider??'—'}/></div>
    {query.isError&&<div className="admin-error">{query.error.message}</div>}
    <div className="observability-list">{data?.items.map(item=><details className={`admin-card error-event ${item.status}`} key={item._id}><summary><span className={`source-badge ${item.source}`}>{item.source}</span><div><b>{item.name}</b><small>{item.message}</small></div><span className="occurrence-count">{item.occurrences}×</span><time>{new Date(item.lastSeenAt).toLocaleString()}</time></summary><div className="error-event-detail"><dl><div><dt>Route</dt><dd>{item.route}</dd></div><div><dt>Release</dt><dd>{item.release}</dd></div><div><dt>First seen</dt><dd>{new Date(item.firstSeenAt).toLocaleString()}</dd></div><div><dt>Request ID</dt><dd>{item.requestId||'—'}</dd></div><div><dt>Browser</dt><dd>{item.userAgent||'—'}</dd></div></dl>{item.stack&&<pre>{item.stack}</pre>}<div className="error-actions"><button className="table-action" onClick={()=>mutation.mutate({id:item._id,status:'open'})}><Bug/>Open</button><button className="table-action" onClick={()=>mutation.mutate({id:item._id,status:'resolved'})}><CheckCircle2/>Resolve</button><button className="table-action" onClick={()=>mutation.mutate({id:item._id,status:'ignored'})}><CircleSlash2/>Ignore</button></div></div></details>)}</div>
    {!data?.items.length&&<div className="admin-card empty-state"><CheckCircle2/><b>No website errors recorded</b><span>New browser, server, and provider errors will be grouped here automatically.</span></div>}
  </>;
}

function Metric({icon:Icon,label,value}:{icon:typeof Activity;label:string;value:string|number}){return <article className="metric-card"><div className="metric-icon"><Icon/></div><span>{label}</span><strong>{value}</strong></article>}
function ReportList({title,rows,empty}:{title:string;rows:string[][];empty:string}){return <section className="admin-card"><div className="card-head"><div><h2>{title}</h2><p>Last seven days</p></div><BarChart3/></div>{rows.length?<div className="report-list">{rows.map(([label,value])=><div key={label}><span>{label}</span><b>{value}</b></div>)}</div>:<div className="empty-state"><Activity/><b>{empty}</b></div>}</section>}

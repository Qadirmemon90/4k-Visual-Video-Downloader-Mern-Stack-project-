import { CircleAlert, ExternalLink, KeyRound, Save, ShieldCheck, Video } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { SocialPlatformIcon, type SocialPlatform } from '../components/SocialPlatformIcon';
import { adminRequest } from './api';
import { useAdminAuth } from './AdminAuth';
import { Toggle } from './AdminSettingsPage';

interface Provider {
  platform: SocialPlatform;
  enabled: boolean;
  maintenance: boolean;
  displayName: string;
  description: string;
  apiUrl: string;
  apiTokenHint: string;
  maxFileSizeMb: number;
  timeoutSeconds: number;
  concurrency: number;
  pageVisible: boolean;
  order: number;
  adapter: {
    configured: boolean;
    mode: 'authorized-api';
    source: 'admin' | 'environment' | 'mixed' | 'missing';
    apiHost: string;
    tokenConfigured: boolean;
    message: string;
  };
}

const marks: Record<SocialPlatform, string> = { instagram: 'ig', facebook: 'fb', tiktok: 'tt', youtube: 'yt' };
const developerPortals: Record<SocialPlatform, string> = {
  instagram: 'https://developers.facebook.com/apps/',
  facebook: 'https://developers.facebook.com/apps/',
  tiktok: 'https://developers.tiktok.com/',
  youtube: 'https://console.cloud.google.com/apis/credentials',
};

export function AdminProvidersPage() {
  const auth = useAdminAuth();
  const client = useQueryClient();
  const [tokens, setTokens] = useState<Partial<Record<SocialPlatform, string>>>({});
  const [clearTokens, setClearTokens] = useState<Partial<Record<SocialPlatform, boolean>>>({});
  const query = useQuery({ queryKey: ['providers'], queryFn: () => adminRequest<Provider[]>('/providers') });
  const mutation = useMutation({
    mutationFn: ({ provider, apiToken, clearApiToken }: { provider: Provider; apiToken: string; clearApiToken: boolean }) => adminRequest<Provider>(`/providers/${provider.platform}`, {
      method: 'PUT',
      body: JSON.stringify({
        enabled: provider.enabled,
        maintenance: provider.maintenance,
        displayName: provider.displayName,
        description: provider.description,
        apiUrl: provider.apiUrl,
        ...(apiToken ? { apiToken } : {}),
        ...(clearApiToken ? { clearApiToken: true } : {}),
        maxFileSizeMb: provider.maxFileSizeMb,
        timeoutSeconds: provider.timeoutSeconds,
        concurrency: provider.concurrency,
        pageVisible: provider.pageVisible,
        order: provider.order,
      }),
    }, auth.csrfToken),
    onSuccess: (saved) => {
      client.setQueryData<Provider[]>(['providers'], (old) => old?.map((item) => item.platform === saved.platform ? saved : item));
      setTokens((old) => ({ ...old, [saved.platform]: '' }));
      setClearTokens((old) => ({ ...old, [saved.platform]: false }));
    },
  });

  function update<K extends keyof Provider>(platform: SocialPlatform, key: K, value: Provider[K]) {
    client.setQueryData<Provider[]>(['providers'], (old) => old?.map((item) => item.platform === platform ? { ...item, [key]: value } : item));
  }

  return <>
    <div className="admin-page-head">
      <div>
        <span className="kicker">PROVIDER CONTROL</span>
        <h1>Video providers</h1>
        <p>Gateway URL and write-only token changes apply immediately. Saved tokens are encrypted and never returned to this page.</p>
      </div>
    </div>
    <div className="provider-credential-help">
      <KeyRound/>
      <div><b>What belongs here?</b><span>Enter the base URL and Bearer token from your own or licensed gateway implementing this website’s /metadata and /download contract. Official social-platform app keys are different and do not automatically provide arbitrary video downloading.</span></div>
    </div>
    {mutation.isError && <div className="admin-error">{mutation.error.message}</div>}
    <div className="provider-admin-grid">
      {query.data?.map((provider) => {
        const apiToken = tokens[provider.platform] ?? '';
        const clearApiToken = clearTokens[provider.platform] ?? false;
        return <article className="admin-card provider-admin-card" key={provider.platform}>
          <div className="provider-title">
            <div className={`platform-mark ${marks[provider.platform]}`}><SocialPlatformIcon platform={provider.platform}/></div>
            <div><h2>{provider.displayName}</h2><span>{provider.enabled ? 'Enabled' : 'Disabled'} · {provider.maintenance ? 'Maintenance' : provider.adapter.configured ? 'Gateway ready' : 'Credentials missing'}</span></div>
            {provider.adapter.configured ? <ShieldCheck/> : <CircleAlert className="provider-warning-icon"/>}
          </div>
          <div className={`provider-adapter-status ${provider.adapter.configured ? 'ready' : 'missing'}`}>
            {provider.adapter.configured ? <ShieldCheck/> : <KeyRound/>}
            <div><b>{provider.adapter.configured ? `Authorized gateway configured (${provider.adapter.source})` : 'Authorization required'}</b><span>{provider.adapter.apiHost || provider.adapter.message}</span></div>
          </div>
          <label className="admin-field">Authorized gateway URL
            <input type="url" inputMode="url" placeholder="https://licensed-gateway.example/v1/" value={provider.apiUrl} onChange={(event) => update(provider.platform, 'apiUrl', event.target.value.trim())}/>
            <small>Leave blank to use this platform’s optional `.env` URL fallback.</small>
          </label>
          <label className="admin-field">Gateway Bearer token
            <input type="password" autoComplete="new-password" placeholder={provider.apiTokenHint ? `Saved token ending ••••${provider.apiTokenHint}` : provider.adapter.tokenConfigured ? 'Token available from environment fallback' : 'Paste a new gateway token'} value={apiToken} disabled={clearApiToken} onChange={(event) => setTokens((old) => ({ ...old, [provider.platform]: event.target.value }))}/>
            <small>Leave blank to keep the current encrypted token. The existing value cannot be viewed.</small>
          </label>
          {provider.apiTokenHint && <label className="clear-token-check"><input type="checkbox" checked={clearApiToken} onChange={(event) => { setClearTokens((old) => ({ ...old, [provider.platform]: event.target.checked })); if (event.target.checked) setTokens((old) => ({ ...old, [provider.platform]: '' })); }}/><span>Remove the saved admin token and use `.env` fallback</span></label>}
          <a className="provider-portal-link" href={developerPortals[provider.platform]} target="_blank" rel="noreferrer">Open official {provider.displayName} developer portal <ExternalLink/></a>
          <Toggle label="Provider enabled" description="Allows requests only when the authorized gateway is configured." checked={provider.enabled} onChange={(value) => update(provider.platform, 'enabled', value)}/>
          <Toggle label="Maintenance mode" description="Temporarily reject requests with a clear status." checked={provider.maintenance} onChange={(value) => update(provider.platform, 'maintenance', value)}/>
          <Toggle label="Public page visible" description="Show this platform in public navigation." checked={provider.pageVisible} onChange={(value) => update(provider.platform, 'pageVisible', value)}/>
          <div className="mini-form-grid">
            <label>Max size (MB)<input type="number" min="1" max="4096" value={provider.maxFileSizeMb} onChange={(event) => update(provider.platform, 'maxFileSizeMb', Number(event.target.value))}/></label>
            <label>Timeout (sec)<input type="number" min="3" max="120" value={provider.timeoutSeconds} onChange={(event) => update(provider.platform, 'timeoutSeconds', Number(event.target.value))}/></label>
            <label>Concurrency<input type="number" min="1" max="50" value={provider.concurrency} onChange={(event) => update(provider.platform, 'concurrency', Number(event.target.value))}/></label>
          </div>
          <label className="admin-field">Description<textarea rows={3} value={provider.description} onChange={(event) => update(provider.platform, 'description', event.target.value)}/></label>
          <button className="secondary-admin-button" onClick={() => mutation.mutate({ provider, apiToken, clearApiToken })} disabled={mutation.isPending || Boolean(apiToken && clearApiToken)}><Save/>{mutation.isPending && mutation.variables?.provider.platform === provider.platform ? 'Saving…' : `Save ${provider.displayName}`}</button>
        </article>;
      })}
    </div>
    {!query.isLoading && !query.data?.length && <div className="empty-state"><Video/><b>No providers configured</b></div>}
  </>;
}

// Local Vite adapter for the publication handlers. In production the same handlers run as Vercel Functions (server/vercelEntry.ts).
import type { Connect, Plugin } from 'vite';
import { pinataPath } from '../src/features/voting/markdown';
import { bindingContentPath, bindingPublishPath } from '../src/features/binding/bindingContent';
import { createPublisher } from './publish';
import { memoryNonceStore } from './nonceStore';
import { send, sendJson, toRequest } from './node';
import { createGraphqlProxy } from './graphql';

/** Local /api/graphql, same allow-list as production. Enabled when SUBGRAPH_URL is set in apps/web/.env.local. */
export function graphqlProxy(subgraphUrl?: string, apiKey?: string): Plugin {
  const handle = createGraphqlProxy(subgraphUrl, apiKey);
  return {
    name: 'dafc-graphql-proxy',
    configureServer(server) { mount(server.middlewares, `http://127.0.0.1:${server.config.server.port}`); },
    configurePreviewServer(server) { mount(server.middlewares, `http://127.0.0.1:${server.config.preview.port}`); },
  };
  function mount(middlewares: Connect.Server, origin: string) {
    middlewares.use((req, res, next) => {
      if (!req.url?.startsWith('/api/graphql?')) return next();
      void handle(toRequest(req, origin)).then(r => send(res, r), () => sendJson(res, 500, { error: 'Error interno.' }));
    });
  }
}

export function pinataPublication(jwt: string | undefined, gateway?: string): Plugin {
  const publisher = createPublisher({ jwt, gateway, store: memoryNonceStore() });
  return {
    name: 'dafc-pinata-publication',
    configureServer(server) {
      const origin = `http://127.0.0.1:${server.config.server.port}`;
      server.middlewares.use((req, res, next) => {
        const binding = req.url === bindingPublishPath;
        const content = req.url?.startsWith(bindingContentPath);
        if (req.url !== pinataPath && !binding && !content) return next();
        // Requests are rebuilt against the dev origin, so reject any other Host header explicitly.
        if (req.headers.host !== new URL(origin).host) return sendJson(res, 403, { error: 'Origen no autorizado.' });
        const request = toRequest(req, origin);
        const response = content
          ? publisher.content(request, req.url!.slice(bindingContentPath.length))
          : publisher.publish(request, binding);
        void response.then(r => send(res, r), () => sendJson(res, 500, { error: 'Error interno.' }));
      });
    },
  };
}

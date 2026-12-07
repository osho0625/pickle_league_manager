import '@/presentation/styles/base.css';
import '@/presentation/styles/dev.css';
import { DevSession } from '@/application/dev/dev-session';
import { TeamAdminService } from '@/application/dev/team-admin-service';
import { DevRpcResultMapper } from '@/infrastructure/dev/dev-rpc-result-mapper';
import { DevRpcSerializer } from '@/infrastructure/dev/dev-rpc-serializer';
import { SupabaseDevGateway } from '@/infrastructure/dev/supabase-dev-gateway';
import { SupabaseClientFactory } from '@/infrastructure/supabase/supabase-client-factory';
import { SupabaseErrorTranslator } from '@/infrastructure/supabase/supabase-error-translator';
import { createDevUiState } from '@/presentation/dev/dev-ui-state';
import { bindDevHandlers } from '@/presentation/dev/handlers';
import { buildPublicBaseUrl } from '@/presentation/dev/public-url';
import { renderDevApp, renderDevConfigError } from '@/presentation/dev/render-dev-app';
import { renderQrCode } from '@/presentation/dev/render-qr-code';
import { ConfigurationError, readConnectionConfig } from '@/shared/connection-config';
import { createLogger } from '@/shared/logger';

/** 書き込み（RPC）のタイムアウト（運営ページと同じ15秒）。 */
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * 具象クラスを組み立てて画面を描く（コンポジションルート）。
 * 開発者PINは `DevSession` のメモリ内だけで保持する。localStorage・sessionStorage は使わない（AC-116）。
 */
function main(): void {
  const root = document.getElementById('app');
  if (root === null) {
    return;
  }
  const logger = createLogger('presentation/dev-main');
  try {
    const client = SupabaseClientFactory.create(readConnectionConfig(import.meta.env));
    const gateway = new SupabaseDevGateway(client, new DevRpcSerializer(), new DevRpcResultMapper(), new SupabaseErrorTranslator(), logger, {
      requestTimeoutMs: REQUEST_TIMEOUT_MS,
    });
    const session = new DevSession(gateway);
    const admin = new TeamAdminService(session, gateway, buildPublicBaseUrl(window.location.href));
    const ui = createDevUiState();
    const render = (): void => renderDevApp(root, ui);
    bindDevHandlers({
      root,
      session,
      admin,
      ui,
      render,
      drawQr: renderQrCode,
      copyText: (text) => navigator.clipboard.writeText(text),
    });
    render();
    logger.info('開発者ページを起動');
  } catch (cause) {
    logger.error('開発者ページを起動できませんでした', cause);
    renderDevConfigError(root);
    if (!(cause instanceof ConfigurationError)) {
      throw cause;
    }
  }
}

main();

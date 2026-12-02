import { readIntegrationEnvironment } from './integration-environment';
import { createContext, type IntegrationContext } from './integration-seed';

export { SEEDED_MATCHES, SEEDED_ROSTER, seedEvent, type IntegrationContext } from './integration-seed';

/** Node の統合試験用。環境変数（`.env.test.local`）を読み、公開キーのクライアントと試験データ投入口を作る。 */
export function createIntegrationContext(): IntegrationContext {
  return createContext(readIntegrationEnvironment());
}

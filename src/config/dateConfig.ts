const getLocalTodayDate = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const isTestEnvironment = (): boolean =>
  typeof process !== 'undefined' &&
  (process.env?.NODE_ENV === 'test' || Boolean(process.env?.JEST_WORKER_ID));

/**
 * Singleton de Configuração de Data de Referência do Sistema.
 * Centraliza a data inicial de referência (Hoje) de forma compartilhada e facilmente customizável.
 */
class DateReferenceManager {
  private static instance: DateReferenceManager;

  // Data de referência travada para suítes de testes
  private lockedTestDefaultDate: string = '2026-07-01';

  private constructor() {}

  public static getInstance(): DateReferenceManager {
    if (!DateReferenceManager.instance) {
      DateReferenceManager.instance = new DateReferenceManager();
    }
    return DateReferenceManager.instance;
  }

  /**
   * Retorna a data de hoje (new Date()) em produção/dev,
   * mantendo a data travada ('2026-07-01') no ambiente de testes.
   */
  public getDefaultDate(): string {
    if (isTestEnvironment()) {
      return this.lockedTestDefaultDate;
    }
    return getLocalTodayDate();
  }
}

export const dateConfig = DateReferenceManager.getInstance();

import { config } from '../config/environment';

export enum LogLevel {
  ERROR = 0,
  WARN = 1,
  INFO = 2,
  DEBUG = 3,
}

class Logger {
  private logLevel: LogLevel;

  constructor() {
    this.logLevel = this.getLogLevelFromConfig(config.log.level);
  }

  private getLogLevelFromConfig(level: string): LogLevel {
    switch (level.toLowerCase()) {
      case 'error':
        return LogLevel.ERROR;
      case 'warn':
        return LogLevel.WARN;
      case 'info':
        return LogLevel.INFO;
      case 'debug':
        return LogLevel.DEBUG;
      default:
        return LogLevel.INFO;
    }
  }

  private formatMessage(level: string, message: string, ...args: any[]): string {
    const timestamp = new Date().toISOString();
    const formattedArgs = args.length > 0 ? ' ' + args.map(arg => 
      typeof arg === 'object' ? JSON.stringify(arg, null, 2) : String(arg)
    ).join(' ') : '';
    
    return `[${timestamp}] [${level}] ${message}${formattedArgs}`;
  }

  private log(level: LogLevel, levelName: string, message: string, ...args: any[]): void {
    if (level <= this.logLevel) {
      const formattedMessage = this.formatMessage(levelName, message, ...args);
      
      switch (level) {
        case LogLevel.ERROR:
          console.error(formattedMessage);
          break;
        case LogLevel.WARN:
          console.warn(formattedMessage);
          break;
        case LogLevel.INFO:
          console.info(formattedMessage);
          break;
        case LogLevel.DEBUG:
          console.debug(formattedMessage);
          break;
      }
    }
  }

  public error(message: string, ...args: any[]): void {
    this.log(LogLevel.ERROR, 'ERROR', message, ...args);
  }

  public warn(message: string, ...args: any[]): void {
    this.log(LogLevel.WARN, 'WARN', message, ...args);
  }

  public info(message: string, ...args: any[]): void {
    this.log(LogLevel.INFO, 'INFO', message, ...args);
  }

  public debug(message: string, ...args: any[]): void {
    this.log(LogLevel.DEBUG, 'DEBUG', message, ...args);
  }

  // Métodos específicos para diferentes contextos
  public database(message: string, ...args: any[]): void {
    this.info(`[DATABASE] ${message}`, ...args);
  }

  public auth(message: string, ...args: any[]): void {
    this.info(`[AUTH] ${message}`, ...args);
  }

  public api(message: string, ...args: any[]): void {
    this.info(`[API] ${message}`, ...args);
  }

  public biometric(message: string, ...args: any[]): void {
    this.info(`[BIOMETRIC] ${message}`, ...args);
  }

  // Método para logging de requests HTTP
  public request(method: string, url: string, statusCode: number, responseTime: number): void {
    const colorCode = statusCode >= 400 ? 'ERROR' : statusCode >= 300 ? 'WARN' : 'INFO';
    this.info(`[REQUEST] ${method} ${url} - ${statusCode} - ${responseTime}ms`);
  }

  // Método para logging de errores con stack trace
  public errorWithStack(message: string, error: Error): void {
    this.error(`${message}: ${error.message}`);
    if (error.stack && this.logLevel >= LogLevel.DEBUG) {
      this.debug('Stack trace:', error.stack);
    }
  }
}

// Exportar instancia singleton del logger
export const logger = new Logger();

// Función helper para logging de performance
export const logPerformance = (operation: string) => {
  const start = Date.now();
  
  return {
    end: () => {
      const duration = Date.now() - start;
      logger.debug(`Performance [${operation}]: ${duration}ms`);
      return duration;
    }
  };
};

// Función helper para logging seguro (oculta datos sensibles)
export const logSafe = (message: string, data: any) => {
  const sensitiveFields = ['password', 'token', 'secret', 'key', 'passwordHash'];
  
  const safeLogs = (obj: any): any => {
    if (typeof obj !== 'object' || obj === null) return obj;
    
    const safe: any = {};
    for (const [key, value] of Object.entries(obj)) {
      if (sensitiveFields.some(field => key.toLowerCase().includes(field))) {
        safe[key] = '[HIDDEN]';
      } else if (typeof value === 'object') {
        safe[key] = safeLogs(value);
      } else {
        safe[key] = value;
      }
    }
    return safe;
  };

  logger.info(message, safeLogs(data));
};
import config from './Config.js';
import {Logging} from '@google-cloud/logging';
import bot from './Bot.js';

export class Logger {
    #cloudLog;

    get config() {
        return config.data?.googleCloud?.logging;
    }

    get cloudLog() {
        return this.#cloudLog ??= new Logging({
            projectId: this.config.projectId,
            credentials: config.data.googleCloud.credentials ?? undefined
        }).log(this.config.logName);
    }

    /**
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    debug(message, error = null) {
        return this.#logMessage('DEBUG', console.debug, message, error);
    }

    /**
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    info(message, error = null) {
        return this.#logMessage('INFO', console.log, message, error);
    }

    /**
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    notice(message, error = null) {
        return this.#logMessage('NOTICE', console.log, message, error);
    }

    /**
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    warn(message, error = null) {
        return this.#logMessage('WARNING', console.warn, message, error);
    }

    /**
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    error(message, error = null) {
        return this.#logMessage('ERROR', console.error, message, error);
    }

    /**
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    critical(message, error = null) {
        return this.#logMessage('CRITICAL', console.error, message, error);
    }

    /**
     * @callback logFunction
     * @param {string | object} message
     */

    /**
     * @param {string} severity
     * @param {logFunction} logFunction
     * @param {string | object} message
     * @param {Error} [error]
     * @returns {Promise}
     */
    #logMessage(severity, logFunction, message, error = null) {
        logFunction(message);
        if (error) {
            logFunction(error);
            message = {
                message,
                error: this.getData(error),
            };
        }

        if (!this.config?.enabled) {
            return Promise.resolve();
        }

        /**
         * @type {import('@google-cloud/logging').LogEntry}
         */
        const metadata = {
            resource: {
                type: 'global',
                labels: {
                    project_id: this.config.projectId,
                    shard_id: bot.client.shard?.ids[0]?.toString() ?? "unknown",
                }
            },
            severity
        };

        return this.cloudLog.write(this.cloudLog.entry(metadata, this.getData(message)));
    }
    
    getData(object) {
        if (object instanceof Error) {
            return {
                name: object.name,
                message: object.message,
                stack: object.stack,
                raw: object,
            };
        } 
        return object;
    }
}

export default new Logger();

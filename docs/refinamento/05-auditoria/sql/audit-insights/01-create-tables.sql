-- PROPOSTA de migração MySQL 8.0.16+; não executada no banco.
-- Aplicar depois da V8 do Audit Service. Datas da origem e timestamps técnicos em UTC.
CREATE TABLE AUDIT_INSIGHT_DAILY (
    activity_date DATE NOT NULL,
    account_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    grain_key BINARY(32) NOT NULL,
    application_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    environment_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    microservice_code VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    feature_code VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    resource_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    resource_revision BIGINT NULL,
    actor_identifier VARCHAR(150) COLLATE utf8mb4_bin NULL,
    change_identifier VARCHAR(150) COLLATE utf8mb4_bin NULL,
    origin_event_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    event_type_code VARCHAR(50) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    outcome VARCHAR(10) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    is_user_action BOOLEAN NOT NULL,
    is_processed_resource BOOLEAN NOT NULL,
    event_count BIGINT UNSIGNED NOT NULL,
    first_occurred_at DATETIME(6) NOT NULL,
    last_occurred_at DATETIME(6) NOT NULL,
    processed_at DATETIME(6) NOT NULL,
    PRIMARY KEY (activity_date, account_identifier, grain_key),
    INDEX ix_insight_account_date (account_identifier, activity_date),
    INDEX ix_insight_service_date (account_identifier, microservice_code, activity_date),
    INDEX ix_insight_origin (account_identifier, origin_event_identifier),
    CHECK (event_count > 0),
    CHECK (resource_revision IS NULL OR resource_revision >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Projeção reconstruível; não é entidade de negócio nem nova fonte de estado do motor.
CREATE TABLE AUDIT_INSIGHT_EXECUTION (
    account_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    origin_event_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    application_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    environment_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    microservice_code VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    feature_code VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    resource_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    request_type_code VARCHAR(50) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    requested_at DATETIME(6) NOT NULL,
    started_at DATETIME(6) NULL,
    terminal_event_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
    completed_at DATETIME(6) NULL,
    outcome VARCHAR(12) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    had_timeout BOOLEAN NOT NULL,
    real_terminal_count INT UNSIGNED NOT NULL,
    request_to_outcome_ms BIGINT NULL,
    execution_duration_ms BIGINT NULL,
    processed_at DATETIME(6) NOT NULL,
    PRIMARY KEY (account_identifier, origin_event_identifier),
    INDEX ix_execution_period (account_identifier, requested_at),
    INDEX ix_execution_resource (account_identifier, microservice_code, feature_code, resource_identifier),
    CHECK (outcome IN ('NO_OUTCOME','SUCCESS','FAILURE','TIMEOUT','CONFLICT'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

-- Fila técnica para reprocessamento; escrita na mesma transação de ingestão do evento.
CREATE TABLE AUDIT_INSIGHT_DIRTY_DAY (
    activity_date DATE NOT NULL,
    account_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    dirty_version BIGINT UNSIGNED NOT NULL DEFAULT 1,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (activity_date, account_identifier)
) ENGINE=InnoDB;

CREATE TABLE AUDIT_INSIGHT_RUN (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    started_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NULL,
    status VARCHAR(12) NOT NULL,
    catalog_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    source_cutoff_at DATETIME(6) NULL,
    processed_partitions INT UNSIGNED NOT NULL DEFAULT 0,
    failure_message VARCHAR(1000) NULL,
    CHECK (status IN ('RUNNING','SUCCESS','FAILED'))
) ENGINE=InnoDB;

-- Visibilidade por partição: API consegue detectar dias não carregados ou pendentes.
CREATE TABLE AUDIT_INSIGHT_PARTITION (
    activity_date DATE NOT NULL,
    account_identifier VARCHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    processed_at DATETIME(6) NOT NULL,
    source_event_count BIGINT UNSIGNED NOT NULL,
    catalog_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    PRIMARY KEY (activity_date, account_identifier)
) ENGINE=InnoDB;

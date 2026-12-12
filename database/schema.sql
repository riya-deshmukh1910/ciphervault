BEGIN;

CREATE TABLE alembic_version (
    version_num VARCHAR(32) NOT NULL, 
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

-- Running upgrade  -> 0001

CREATE TABLE users (
    id UUID NOT NULL, 
    email VARCHAR(254) NOT NULL, 
    username VARCHAR(30) NOT NULL, 
    password_hash VARCHAR(255) NOT NULL, 
    is_active BOOLEAN DEFAULT true NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_users PRIMARY KEY (id)
);

CREATE UNIQUE INDEX ix_users_email ON users (email);

CREATE UNIQUE INDEX uq_users_username_lower ON users (lower(username));

CREATE TABLE encryption_history (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    operation VARCHAR(32) NOT NULL, 
    status VARCHAR(16) NOT NULL, 
    details TEXT, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_encryption_history PRIMARY KEY (id), 
    CONSTRAINT ck_encryption_history_operation_valid CHECK (operation IN ('text_encrypt', 'text_decrypt')), 
    CONSTRAINT ck_encryption_history_status_valid CHECK (status IN ('success', 'failed')), 
    CONSTRAINT fk_encryption_history_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_encryption_history_user_created ON encryption_history (user_id, created_at);

CREATE TABLE image_history (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    operation VARCHAR(32) NOT NULL, 
    status VARCHAR(16) NOT NULL, 
    file_name VARCHAR(255), 
    file_size BIGINT, 
    details TEXT, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_image_history PRIMARY KEY (id), 
    CONSTRAINT ck_image_history_operation_valid CHECK (operation IN ('image_encode', 'image_extract', 'image_encrypt', 'image_decrypt')), 
    CONSTRAINT ck_image_history_status_valid CHECK (status IN ('success', 'failed')), 
    CONSTRAINT ck_image_history_file_size_non_negative CHECK (file_size IS NULL OR file_size >= 0), 
    CONSTRAINT fk_image_history_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_image_history_user_created ON image_history (user_id, created_at);

CREATE TABLE security_reports (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    file_name VARCHAR(255) NOT NULL, 
    file_size BIGINT, 
    sha256 VARCHAR(64) NOT NULL, 
    verdict VARCHAR(32) NOT NULL, 
    integrity_status VARCHAR(16) NOT NULL, 
    summary TEXT, 
    report JSONB NOT NULL, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_security_reports PRIMARY KEY (id), 
    CONSTRAINT ck_security_reports_integrity_valid CHECK (integrity_status IN ('verified', 'mismatch', 'no_reference')), 
    CONSTRAINT ck_security_reports_verdict_valid CHECK (verdict IN ('no_indicators', 'possible_hidden_data')), 
    CONSTRAINT ck_security_reports_sha256_length CHECK (length(sha256) = 64), 
    CONSTRAINT fk_security_reports_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);

CREATE INDEX ix_security_reports_user_created ON security_reports (user_id, created_at);

CREATE TABLE shared_files (
    id UUID NOT NULL, 
    user_id UUID NOT NULL, 
    file_name VARCHAR(255) NOT NULL, 
    storage_key VARCHAR(512) NOT NULL, 
    size_bytes BIGINT NOT NULL, 
    token_hash VARCHAR(64) NOT NULL, 
    password_hash VARCHAR(255), 
    one_time BOOLEAN DEFAULT false NOT NULL, 
    max_access INTEGER, 
    access_count INTEGER DEFAULT '0' NOT NULL, 
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL, 
    revoked_at TIMESTAMP WITH TIME ZONE, 
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    CONSTRAINT pk_shared_files PRIMARY KEY (id), 
    CONSTRAINT ck_shared_files_access_count_non_negative CHECK (access_count >= 0), 
    CONSTRAINT ck_shared_files_max_access_positive CHECK (max_access IS NULL OR max_access >= 1), 
    CONSTRAINT ck_shared_files_size_non_negative CHECK (size_bytes >= 0), 
    CONSTRAINT fk_shared_files_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
    CONSTRAINT uq_shared_files_storage_key UNIQUE (storage_key), 
    CONSTRAINT uq_shared_files_token_hash UNIQUE (token_hash)
);

CREATE INDEX ix_shared_files_expires_at ON shared_files (expires_at);

CREATE INDEX ix_shared_files_user_created ON shared_files (user_id, created_at);

CREATE TABLE access_logs (
    id UUID NOT NULL, 
    shared_file_id UUID NOT NULL, 
    accessed_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
    success BOOLEAN NOT NULL, 
    reason VARCHAR(32) NOT NULL, 
    ip_address VARCHAR(45), 
    CONSTRAINT pk_access_logs PRIMARY KEY (id), 
    CONSTRAINT fk_access_logs_shared_file_id_shared_files FOREIGN KEY(shared_file_id) REFERENCES shared_files (id) ON DELETE CASCADE
);

CREATE INDEX ix_access_logs_file_time ON access_logs (shared_file_id, accessed_at);

INSERT INTO alembic_version (version_num) VALUES ('0001') RETURNING alembic_version.version_num;

-- Running upgrade 0001 -> 0002

ALTER TABLE shared_files ADD COLUMN file_deleted_at TIMESTAMP WITH TIME ZONE;

UPDATE alembic_version SET version_num='0002' WHERE alembic_version.version_num = '0001';

COMMIT;


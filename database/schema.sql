-- WorkSphere PMS - MySQL schema
-- (Spring Boot creates the same tables automatically; run this file only if you
--  prefer to create the database manually, e.g. in MySQL Workbench.)

CREATE DATABASE IF NOT EXISTS worksphere_pms CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE worksphere_pms;

CREATE TABLE IF NOT EXISTS users (
    id        BIGINT       NOT NULL AUTO_INCREMENT,
    name      VARCHAR(255) NOT NULL,
    email     VARCHAR(255) NOT NULL,
    password  VARCHAR(255) NOT NULL,
    role      VARCHAR(30)  NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS projects (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    project_name  VARCHAR(255) NOT NULL,
    members       VARCHAR(500),
    description   VARCHAR(2000),
    start_date    DATE,
    deadline      DATE,
    status        VARCHAR(30),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

-- which employees can open which project
CREATE TABLE IF NOT EXISTS user_projects (
    user_id     BIGINT NOT NULL,
    project_id  BIGINT NOT NULL,
    PRIMARY KEY (user_id, project_id),
    CONSTRAINT fk_up_user    FOREIGN KEY (user_id)    REFERENCES users (id)    ON DELETE CASCADE,
    CONSTRAINT fk_up_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_members (
    id            BIGINT       NOT NULL AUTO_INCREMENT,
    user_id       BIGINT,
    name          VARCHAR(255) NOT NULL,
    email         VARCHAR(255),
    role          VARCHAR(100),
    department    VARCHAR(100),
    project_name  VARCHAR(255),
    project_id    BIGINT,
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_member_projects (
    team_member_id  BIGINT NOT NULL,
    project_id      BIGINT NOT NULL,
    PRIMARY KEY (team_member_id, project_id),
    CONSTRAINT fk_tmp_member  FOREIGN KEY (team_member_id) REFERENCES team_members (id) ON DELETE CASCADE,
    CONSTRAINT fk_tmp_project FOREIGN KEY (project_id)     REFERENCES projects (id)     ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS tasks (
    id                    BIGINT       NOT NULL AUTO_INCREMENT,
    task_name             VARCHAR(255) NOT NULL,
    description           VARCHAR(2000),
    assigned_to           VARCHAR(255),
    assigned_to_user_id   BIGINT,
    project_id            BIGINT       NOT NULL,
    priority              VARCHAR(20),
    deadline              DATE,
    status                VARCHAR(30),
    PRIMARY KEY (id),
    CONSTRAINT fk_tasks_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meetings (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    title            VARCHAR(255) NOT NULL,
    project_id       BIGINT,
    project_name     VARCHAR(255),
    meeting_date     DATE,
    meeting_time     TIME,
    duration         INT,
    agenda           VARCHAR(2000),
    link             VARCHAR(500),
    organizer_id     BIGINT,
    organizer_email  VARCHAR(255),
    organizer_name   VARCHAR(255),
    status           VARCHAR(30),
    created_at       DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_meetings_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meeting_attendee_ids (
    meeting_id   BIGINT NOT NULL,
    pos          INT    NOT NULL,
    attendee_id  BIGINT,
    PRIMARY KEY (meeting_id, pos),
    CONSTRAINT fk_mai_meeting FOREIGN KEY (meeting_id) REFERENCES meetings (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meeting_attendee_emails (
    meeting_id      BIGINT NOT NULL,
    pos             INT    NOT NULL,
    attendee_email  VARCHAR(255),
    PRIMARY KEY (meeting_id, pos),
    CONSTRAINT fk_mae_meeting FOREIGN KEY (meeting_id) REFERENCES meetings (id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS meeting_requests (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    title            VARCHAR(255) NOT NULL,
    agenda           VARCHAR(2000),
    project_id       BIGINT,
    project_name     VARCHAR(255),
    requester_id     BIGINT,
    requester_email  VARCHAR(255),
    requester_name   VARCHAR(255),
    manager_id       BIGINT,
    manager_email    VARCHAR(255),
    preferred_date   DATE,
    preferred_time   TIME,
    status           VARCHAR(30)  NOT NULL,
    reviewed_by_id   BIGINT,
    reviewed_at      DATETIME(6),
    created_at       DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_mr_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notifications (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    recipient_id     BIGINT,
    recipient_email  VARCHAR(255),
    title            VARCHAR(255),
    message          VARCHAR(1000),
    type             VARCHAR(50),
    related_id       VARCHAR(100),
    is_read          BIT          NOT NULL,
    created_at       DATETIME(6),
    PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS notes (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    project_id       BIGINT       NOT NULL,
    project_name     VARCHAR(255),
    title            VARCHAR(255) NOT NULL,
    content          LONGTEXT     NOT NULL,
    category         VARCHAR(50),
    is_pinned        BIT          NOT NULL,
    created_by       BIGINT,
    created_by_name  VARCHAR(255),
    created_at       DATETIME(6),
    updated_at       DATETIME(6),
    PRIMARY KEY (id),
    CONSTRAINT fk_notes_project FOREIGN KEY (project_id) REFERENCES projects (id) ON DELETE CASCADE
) ENGINE=InnoDB;

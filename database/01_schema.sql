CREATE DATABASE IF NOT EXISTS powerwash CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE powerwash;
CREATE TABLE branches (
    id INT PRIMARY KEY,
    code VARCHAR(24) UNIQUE NOT NULL,
    name VARCHAR(120) UNIQUE NOT NULL,
    municipality VARCHAR(120) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE users (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100) NOT NULL DEFAULT '',
    last_name VARCHAR(100) NOT NULL,
    email VARCHAR(190) UNIQUE NULL,
    phone VARCHAR(40) NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(24) NOT NULL,
    branch_id INT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'activated',
    previous_status VARCHAR(24) NULL,
    email_verified TINYINT NOT NULL DEFAULT 0,
    phone_verified TINYINT NOT NULL DEFAULT 0,
    phone_confirmed TINYINT NOT NULL DEFAULT 0,
    address VARCHAR(500) NOT NULL DEFAULT '',
    photo_url VARCHAR(500) NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME NULL,
    deleted_at DATETIME NULL,
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    CHECK(role IN ('Owner','Admin','Cashier','Stock Manager')),
    CHECK(status IN ('pending','activated','deactivated'))
) ENGINE=InnoDB;

CREATE TABLE customers (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    phone VARCHAR(40),
    email VARCHAR(190),
    address VARCHAR(500),
    source_key VARCHAR(64) UNIQUE NULL,
    INDEX(name),
    INDEX(phone)
) ENGINE=InnoDB;

CREATE TABLE categories (
    id INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    icon_key VARCHAR(60)
) ENGINE=InnoDB;

CREATE TABLE units (
    id INT PRIMARY KEY,
    name VARCHAR(20) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE stock_items (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(200) NOT NULL,
    sku VARCHAR(40),
    category_id INT NOT NULL,
    unit_id INT NOT NULL,
    branch_id INT NOT NULL,
    quantity DECIMAL(14,3) NOT NULL DEFAULT 0,
    reorder_level DECIMAL(14,3) NOT NULL DEFAULT 0,
    photo_url VARCHAR(500),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at DATETIME NULL,
    FOREIGN KEY(category_id) REFERENCES categories(id),
    FOREIGN KEY(unit_id) REFERENCES units(id),
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    INDEX(branch_id,deleted_at),
    CHECK(quantity>=0),
    CHECK(reorder_level>=0)
) ENGINE=InnoDB;

CREATE TABLE products (
    sku VARCHAR(40) PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    kind VARCHAR(80),
    price DECIMAL(12,2) NOT NULL,
    unit VARCHAR(80),
    source_json LONGTEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE catalog_items (
    id VARCHAR(80) PRIMARY KEY,
    sku VARCHAR(40) NULL,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(40) NOT NULL,
    subcategory VARCHAR(50),
    price DECIMAL(12,2) NULL,
    description TEXT,
    image VARCHAR(500),
    enabled TINYINT NOT NULL DEFAULT 1,
    archived TINYINT NOT NULL DEFAULT 0,
    config_json LONGTEXT NOT NULL,
    FOREIGN KEY(sku) REFERENCES products(sku)
) ENGINE=InnoDB;

CREATE TABLE catalog_branches (
    item_id VARCHAR(80) NOT NULL,
    branch_id INT NOT NULL,
    price DECIMAL(12,2) NULL,
    stock_item_id BIGINT NULL,
    stock_quantity DECIMAL(12,3) NOT NULL DEFAULT 0,
    PRIMARY KEY(item_id,branch_id),
    FOREIGN KEY(item_id) REFERENCES catalog_items(id) ON DELETE CASCADE,
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    FOREIGN KEY(stock_item_id) REFERENCES stock_items(id) ON DELETE SET NULL,
    CHECK(stock_quantity>=0)
) ENGINE=InnoDB;

CREATE TABLE laundry_types (
    id VARCHAR(80) PRIMARY KEY,
    bundle_id VARCHAR(80) NULL,
    name VARCHAR(100) NOT NULL,
    config_json LONGTEXT NOT NULL,
    FOREIGN KEY(bundle_id) REFERENCES catalog_items(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE bundle_prices (
    bundle_id VARCHAR(80) NOT NULL,
    type_id VARCHAR(80) NOT NULL,
    branch_id INT NOT NULL,
    max_kg DECIMAL(10,3),
    enabled TINYINT NOT NULL DEFAULT 1,
    prices_json TEXT NOT NULL,
    PRIMARY KEY(bundle_id,type_id,branch_id),
    FOREIGN KEY(bundle_id) REFERENCES catalog_items(id) ON DELETE CASCADE,
    FOREIGN KEY(type_id) REFERENCES laundry_types(id) ON DELETE CASCADE,
    FOREIGN KEY(branch_id) REFERENCES branches(id)
) ENGINE=InnoDB;

CREATE TABLE orders (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    order_no VARCHAR(40) UNIQUE NOT NULL,
    source_id VARCHAR(80) UNIQUE NULL,
    customer_id BIGINT NULL,
    branch_id INT NOT NULL,
    user_id BIGINT NULL,
    customer_name VARCHAR(200) NOT NULL,
    phone VARCHAR(40),
    email VARCHAR(190),
    customer_address VARCHAR(500),
    cashier_name VARCHAR(200) NOT NULL,
    created_at DATETIME NOT NULL,
    paid_at DATETIME NULL,
    subtotal DECIMAL(14,2) NOT NULL,
    total DECIMAL(14,2) NOT NULL,
    status VARCHAR(24) NOT NULL,
    collection_method VARCHAR(100),
    collection_detail VARCHAR(500),
    collection_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    return_method VARCHAR(100),
    return_detail VARCHAR(500),
    return_fee DECIMAL(12,2) NOT NULL DEFAULT 0,
    archived TINYINT NOT NULL DEFAULT 0,
    archive_reason TEXT,
    refunded_at DATETIME NULL,
    refund_reason TEXT,
    receipt_issued TINYINT NOT NULL DEFAULT 0,
    receipt_prints INT NOT NULL DEFAULT 0,
    laundry_status VARCHAR(40) NOT NULL DEFAULT 'pending',
    simulated_time TINYINT NOT NULL DEFAULT 0,
    payment_missing TINYINT NOT NULL DEFAULT 0,
    version INT NOT NULL DEFAULT 1,
    activity_json LONGTEXT NOT NULL,
    FOREIGN KEY(customer_id) REFERENCES customers(id),
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX(branch_id,created_at),
    INDEX(status,paid_at),
    INDEX(customer_name),
    CHECK(total>=0)
) ENGINE=InnoDB;

CREATE TABLE order_items (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    source_line_id VARCHAR(80) UNIQUE NULL,
    order_id BIGINT NOT NULL,
    product_sku VARCHAR(40) NULL,
    catalog_id VARCHAR(80) NULL,
    name VARCHAR(255) NOT NULL,
    kind VARCHAR(80),
    quantity DECIMAL(12,3) NOT NULL,
    unit_price DECIMAL(12,2) NOT NULL,
    line_total DECIMAL(14,2) NOT NULL,
    details_json LONGTEXT NOT NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    FOREIGN KEY(product_sku) REFERENCES products(sku),
    FOREIGN KEY(catalog_id) REFERENCES catalog_items(id) ON DELETE SET NULL,
    INDEX(order_id),
    CHECK(quantity>0)
) ENGINE=InnoDB;

CREATE TABLE payments (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    order_id BIGINT NOT NULL UNIQUE,
    method VARCHAR(40) NULL,
    status VARCHAR(24) NOT NULL,
    amount_due DECIMAL(14,2) NOT NULL,
    amount_paid DECIMAL(14,2) NOT NULL,
    amount_received DECIMAL(14,2) NULL,
    change_amount DECIMAL(14,2) NULL,
    outstanding DECIMAL(14,2) NOT NULL,
    reference_no VARCHAR(100),
    paid_at DATETIME NULL,
    source_json LONGTEXT NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    CHECK(amount_paid>=0)
) ENGINE=InnoDB;

CREATE TABLE stock_adjustments (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    stock_item_id BIGINT NULL,
    branch_id INT NOT NULL,
    adjusted_by BIGINT NULL,
    actor_name VARCHAR(200) NOT NULL,
    product_name VARCHAR(200) NOT NULL,
    unit_name VARCHAR(20) NOT NULL,
    type VARCHAR(24) NOT NULL,
    quantity_change DECIMAL(14,3) NOT NULL,
    reason VARCHAR(100) NOT NULL,
    reason_details TEXT,
    balance_before DECIMAL(14,3) NOT NULL,
    balance_after DECIMAL(14,3) NOT NULL,
    created_at DATETIME NOT NULL,
    order_id BIGINT NULL,
    FOREIGN KEY(stock_item_id) REFERENCES stock_items(id) ON DELETE SET NULL,
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    FOREIGN KEY(adjusted_by) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id),
    INDEX(branch_id,created_at)
) ENGINE=InnoDB;

CREATE TABLE restock_lists (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    branch_id INT NULL,
    created_by BIGINT NULL,
    notes TEXT,
    created_at DATETIME NOT NULL,
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    FOREIGN KEY(created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE restock_list_items (
    list_id BIGINT NOT NULL,
    stock_item_id BIGINT NULL,
    product_name VARCHAR(200) NOT NULL,
    quantity DECIMAL(14,3) NOT NULL,
    FOREIGN KEY(list_id) REFERENCES restock_lists(id) ON DELETE CASCADE,
    FOREIGN KEY(stock_item_id) REFERENCES stock_items(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE activity_log (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    actor_id BIGINT NULL,
    actor_name VARCHAR(200) NOT NULL,
    branch_id INT NULL,
    title VARCHAR(200) NOT NULL,
    action VARCHAR(80) NOT NULL,
    source_type VARCHAR(40) NOT NULL,
    source_ref VARCHAR(100) NULL,
    description TEXT,
    changes_json LONGTEXT NOT NULL,
    occurred_at DATETIME NOT NULL,
    recorded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    is_import TINYINT NOT NULL DEFAULT 0,
    FOREIGN KEY(actor_id) REFERENCES users(id) ON DELETE SET NULL,
    FOREIGN KEY(branch_id) REFERENCES branches(id),
    INDEX(actor_id,occurred_at),
    INDEX(branch_id,occurred_at),
    INDEX(source_type,source_ref)
) ENGINE=InnoDB;

CREATE TABLE auth_tokens (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    user_id BIGINT NOT NULL,
    kind VARCHAR(40) NOT NULL,
    token_hash CHAR(64) UNIQUE NOT NULL,
    payload_json LONGTEXT NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE login_attempts (
    bucket VARCHAR(190) PRIMARY KEY,
    attempts INT NOT NULL,
    last_attempt DATETIME NOT NULL
) ENGINE=InnoDB;

CREATE TABLE idempotency_keys (
    request_key VARCHAR(100) PRIMARY KEY,
    user_id BIGINT NOT NULL,
    request_hash CHAR(64) NOT NULL,
    order_id BIGINT NULL,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(order_id) REFERENCES orders(id)
) ENGINE=InnoDB;

CREATE TABLE source_rows (
    sheet_no INT NOT NULL,
    row_no INT NOT NULL,
    source_ref VARCHAR(100),
    cells_json LONGTEXT NOT NULL,
    PRIMARY KEY(sheet_no,row_no)
) ENGINE=InnoDB;

CREATE TABLE import_issues (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(80) NOT NULL,
    source_ref VARCHAR(100),
    details TEXT NOT NULL
) ENGINE=InnoDB;

CREATE TABLE app_meta (
    name VARCHAR(80) PRIMARY KEY,
    value LONGTEXT NOT NULL
) ENGINE=InnoDB;

INSERT INTO app_meta VALUES('catalog_version','1'),('catalog_next_id','1000');

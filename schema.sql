-- SQL Script to initialize equipment database tables
-- Run this in the 'equipment' database

SET NAMES utf8mb4;

-- Categories of equipment
CREATE TABLE IF NOT EXISTS asset_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  created_at DATETIME DEFAULT NOW()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Departments (can be synced from HosXP or managed separately)
CREATE TABLE IF NOT EXISTS asset_departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dept_code VARCHAR(20),
  dept_name VARCHAR(200) NOT NULL,
  location VARCHAR(200),
  contact_person VARCHAR(100),
  phone VARCHAR(50),
  is_active TINYINT(1) DEFAULT 1,
  created_at DATETIME DEFAULT NOW()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Main equipment table
CREATE TABLE IF NOT EXISTS asset_equipment (
  id INT AUTO_INCREMENT PRIMARY KEY,
  asset_no VARCHAR(50) UNIQUE NOT NULL COMMENT 'เลขครุภัณฑ์',
  asset_name VARCHAR(200) NOT NULL COMMENT 'ชื่อครุภัณฑ์',
  category_id INT,
  brand VARCHAR(100),
  model VARCHAR(100),
  serial_no VARCHAR(100),
  spec TEXT COMMENT 'สเปกอุปกรณ์',
  purchase_date DATE,
  purchase_price DECIMAL(12,2),
  warranty_expire DATE,
  home_dept_id INT COMMENT 'แผนกประจำ',
  current_dept_id INT COMMENT 'แผนกที่ใช้งานปัจจุบัน',
  status ENUM('active','broken','retired','available') DEFAULT 'active' COMMENT 'สถานะ',
  image_path VARCHAR(500),
  notes TEXT,
  created_by VARCHAR(50),
  created_at DATETIME DEFAULT NOW(),
  updated_at DATETIME DEFAULT NOW() ON UPDATE NOW(),
  INDEX idx_asset_no (asset_no),
  INDEX idx_status (status),
  INDEX idx_current_dept (current_dept_id),
  FOREIGN KEY (category_id) REFERENCES asset_categories(id) ON DELETE SET NULL,
  FOREIGN KEY (home_dept_id) REFERENCES asset_departments(id) ON DELETE SET NULL,
  FOREIGN KEY (current_dept_id) REFERENCES asset_departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Repair / maintenance history
CREATE TABLE IF NOT EXISTS asset_repairs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  equipment_id INT NOT NULL,
  repair_date DATE NOT NULL,
  problem_desc TEXT COMMENT 'ปัญหาที่พบ',
  fix_desc TEXT COMMENT 'วิธีแก้ไข',
  parts_replaced TEXT COMMENT 'อะไหล่ที่เปลี่ยน',
  cost DECIMAL(10,2) DEFAULT 0,
  technician VARCHAR(100) COMMENT 'ช่างซ่อม',
  vendor VARCHAR(100) COMMENT 'บริษัทซ่อม',
  next_maintenance_date DATE,
  created_by VARCHAR(50),
  created_at DATETIME DEFAULT NOW(),
  FOREIGN KEY (equipment_id) REFERENCES asset_equipment(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Loan / transfer records
CREATE TABLE IF NOT EXISTS asset_loans (
  id INT AUTO_INCREMENT PRIMARY KEY,
  equipment_id INT NOT NULL,
  from_dept_id INT COMMENT 'แผนกต้นทาง',
  to_dept_id INT NOT NULL COMMENT 'แผนกปลายทาง',
  loan_date DATETIME NOT NULL,
  expected_return_date DATE,
  actual_return_date DATETIME,
  loan_by VARCHAR(50) COMMENT 'ผู้ยืม (username)',
  return_by VARCHAR(50) COMMENT 'ผู้คืน (username)',
  purpose TEXT COMMENT 'วัตถุประสงค์การยืม',
  status ENUM('active','returned') DEFAULT 'active',
  notes TEXT,
  created_at DATETIME DEFAULT NOW(),
  FOREIGN KEY (equipment_id) REFERENCES asset_equipment(id) ON DELETE CASCADE,
  FOREIGN KEY (from_dept_id) REFERENCES asset_departments(id) ON DELETE SET NULL,
  FOREIGN KEY (to_dept_id) REFERENCES asset_departments(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Seed default categories
INSERT IGNORE INTO asset_categories (name, description) VALUES
('คอมพิวเตอร์ตั้งโต๊ะ', 'Desktop PC'),
('โน้ตบุ๊ก', 'Notebook / Laptop'),
('เครื่องพิมพ์', 'Printer'),
('สแกนเนอร์', 'Scanner'),
('จอมอนิเตอร์', 'Monitor / Display'),
('UPS', 'เครื่องสำรองไฟ'),
('เครือข่าย', 'Switch, Router, Access Point'),
('โปรเจคเตอร์', 'Projector'),
('สมาร์ทโฟน/แท็บเล็ต', 'Mobile Device'),
('อื่นๆ', 'อุปกรณ์อื่นๆ');

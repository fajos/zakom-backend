-- Create database
CREATE DATABASE zakom_lab;

-- Connect to database
-- \c zakom_lab;

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    role VARCHAR(20) NOT NULL CHECK (role IN ('superadmin', 'admin', 'reception', 'lab')),
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Patients table
CREATE TABLE patients (
    id SERIAL PRIMARY KEY,
    patient_id VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL,
    email VARCHAR(100),
    age INTEGER,
    gender VARCHAR(10) CHECK (gender IN ('male', 'female', 'other')),
    address TEXT,
    registered_by INTEGER REFERENCES users(id),
    registered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tests catalog table
CREATE TABLE tests_catalog (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    category VARCHAR(50),
    reference_range TEXT,
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Doctors referral table
CREATE TABLE doctors (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    discount_rate DECIMAL(5,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Visits (test orders) table
CREATE TABLE visits (
    id SERIAL PRIMARY KEY,
    visit_number VARCHAR(20) UNIQUE NOT NULL,
    patient_id INTEGER REFERENCES patients(id),
    doctor_id INTEGER REFERENCES doctors(id),
    subtotal DECIMAL(10,2) NOT NULL,
    discount DECIMAL(10,2) DEFAULT 0,
    discount_rate DECIMAL(5,2) DEFAULT 0,
    total_amount DECIMAL(10,2) NOT NULL,
    paid_amount DECIMAL(10,2) NOT NULL,
    balance DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'cancelled')),
    result TEXT,
    result_file VARCHAR(255),
    completed_by INTEGER REFERENCES users(id),
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);

-- Visit tests (junction table for many-to-many)
CREATE TABLE visit_tests (
    id SERIAL PRIMARY KEY,
    visit_id INTEGER REFERENCES visits(id),
    test_id INTEGER REFERENCES tests_catalog(id),
    result_value TEXT,
    is_abnormal BOOLEAN DEFAULT false
);

-- Create indexes for performance
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_is_active ON users(is_active);
CREATE INDEX idx_patients_phone ON patients(phone);
CREATE INDEX idx_patients_name ON patients(name);
CREATE INDEX idx_visits_patient_id ON visits(patient_id);
CREATE INDEX idx_visits_status ON visits(status);
CREATE INDEX idx_visits_created_at ON visits(created_at);
CREATE INDEX idx_visit_tests_visit_id ON visit_tests(visit_id);

-- Insert default superadmin (password: super123)
-- Password hash is bcrypt of 'super123'
INSERT INTO users (username, password_hash, name, email, role, is_active) 
VALUES ('superadmin', '$2b$10$67RZACgbZgkIIzuaNnOrLeqFln0zCosj8JEqPEkfDneo4YXGXYuR', 'Super Administrator', 'superadmin@zakom.com', 'superadmin', true);

-- Insert default test catalog
INSERT INTO tests_catalog (name, price, category, reference_range) VALUES
('Complete Blood Count (CBC)', 5000, 'Hematology', 'WBC: 4.5-11.0, RBC: 4.5-5.9, Hgb: 13.5-17.5, PLT: 150-450'),
('Malaria Test', 2000, 'Parasitology', 'Negative / Positive'),
('Blood Sugar (Fasting)', 3000, 'Biochemistry', '70-100 mg/dL'),
('Blood Sugar (Random)', 3000, 'Biochemistry', '<140 mg/dL'),
('Lipid Profile', 8000, 'Biochemistry', 'Chol: <200, TG: <150, HDL: >40, LDL: <100'),
('Liver Function Test', 7000, 'Biochemistry', 'ALT: 10-40, AST: 10-40, ALP: 30-120'),
('Kidney Function Test', 7000, 'Biochemistry', 'Creatinine: 0.6-1.2, Urea: 7-20'),
('Urinalysis', 2500, 'Urinalysis', 'Clear, pH 5.0-8.0, Protein: Negative'),
('COVID-19 Test', 15000, 'Molecular', 'Negative / Positive'),
('Typhoid Test', 3500, 'Serology', 'Negative / Positive');

-- Insert default doctors
INSERT INTO doctors (name, discount_rate) VALUES
('Self (Walk-in)', 0),
('Dr. John Smith', 5),
('Dr. Jane Doe', 10);
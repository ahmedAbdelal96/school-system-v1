-- Database initialization script for School Management System
-- This script runs when the PostgreSQL container starts for the first time

-- Create the main database if it doesn't exist
-- (This is handled by POSTGRES_DB environment variable)

-- Create additional databases if needed (for multi-schema setup)
-- CREATE DATABASE school_archive;

-- Set timezone
SET timezone = 'UTC';

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create a sample admin user (for development)
-- Note: In production, this should be done through the application

-- Log initialization
DO $$
BEGIN
    RAISE NOTICE 'School Management Database initialized successfully';
END $$;

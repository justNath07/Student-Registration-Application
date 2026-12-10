/* student Registration: SQL Server schema and setup script (dummy data) run this whole file once in SSMS or the VS Code"SQL Server (mssql)" extension.*/
IF DB_ID('StudentRegistration') IS NULL CREATE DATABASE StudentRegistration;
GO
USE StudentRegistration;
GO

IF OBJECT_ID('dbo.Students', 'U') IS NULL
CREATE TABLE dbo.Students (
    Id             INT IDENTITY(1,1) NOT NULL CONSTRAINT PK_Students PRIMARY KEY,
    IqamaNumber    CHAR(10)      NOT NULL CONSTRAINT UQ_Students_IqamaNumber UNIQUE,
    FirstName      NVARCHAR(50)  NOT NULL,
    LastName       NVARCHAR(50)  NOT NULL,
    DateOfBirth    DATE          NOT NULL,
    Gender         NVARCHAR(10)  NOT NULL,
    Nationality    NVARCHAR(60)  NOT NULL,
    Email          NVARCHAR(254) NOT NULL,
    Mobile         CHAR(10)      NOT NULL,
    City           NVARCHAR(60)  NOT NULL,
    Address        NVARCHAR(200) NULL,
    University     NVARCHAR(120) NOT NULL,
    Specialization NVARCHAR(120) NOT NULL,
    EducationLevel NVARCHAR(20)  NOT NULL,
    CreatedAt      DATETIME2     NOT NULL CONSTRAINT DF_Students_CreatedAt DEFAULT SYSUTCDATETIME(),
    UpdatedAt      DATETIME2     NOT NULL CONSTRAINT DF_Students_UpdatedAt DEFAULT SYSUTCDATETIME(),
    -- Last line of defence: the API validates too, but the database refuses bad data on its own.
    CONSTRAINT CK_Students_Iqama CHECK (IqamaNumber LIKE '[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
    CONSTRAINT CK_Students_Mobile CHECK (Mobile LIKE '05[0-9][0-9][0-9][0-9][0-9][0-9][0-9][0-9]'),
    CONSTRAINT CK_Students_Gender CHECK (Gender IN ('Male', 'Female')),
    CONSTRAINT CK_Students_Level CHECK (EducationLevel IN ('Diploma', 'Bachelor', 'Master', 'PhD'))
);
GO
--dummy records(only inserted into an empty table)
IF NOT EXISTS (SELECT 1 FROM dbo.Students)
INSERT INTO dbo.Students
    (IqamaNumber, FirstName, LastName, DateOfBirth, Gender, Nationality, Email, Mobile, City, Address, University, Specialization, EducationLevel)
VALUES
    ('2000000000', N'Ahmed', N'Ali',   '2001-04-12', 'Male',   N'Saudi',    'ahmed@example.com',       '0500000000', N'Jeddah', N'Al Rawdah District', N'Example University',    N'Computer Science', 'Bachelor'),
    ('2000000001', N'Sara',  N'Hassan', '2000-09-23', 'Female', N'Egyptian', 'sara.hassan@example.com', '0500000001', N'Riyadh', N'Al Olaya',           N'Riyadh Tech Institute', N'Data Science',     'Master'),
    ('2000000002', N'Omar',  N'Khan',   '2002-01-30', 'Male',   N'Pakistani', 'omar.khan@example.com',   '0500000002', N'Dammam', NULL,                  N'Eastern College',       N'Mechanical Engineering', 'Diploma');
GO
--least privilege login for the API (the server never needs to alter the schema).
--change the password here AND in backend/.env.
IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = 'student_app')
    CREATE LOGIN student_app WITH PASSWORD = 'nath_0707', CHECK_POLICY = OFF;
GO
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'student_app')
    CREATE USER student_app FOR LOGIN student_app;
GO
ALTER ROLE db_datareader ADD MEMBER student_app;
ALTER ROLE db_datawriter ADD MEMBER student_app;
GO
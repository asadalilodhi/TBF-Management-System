const fs = require('fs');
const path = require('path');

const schemaPath = path.join(__dirname, '../db_setup/01_schema.sql');
let content = fs.readFileSync(schemaPath, 'utf8');

// 1. Remove Sections table
content = content.replace(/-- Sections within grades.*?UNIQUE\(grade_id, code\)\n\);\n/s, '');

// 2. Remove current_section_id from students
content = content.replace(/    current_section_id UUID REFERENCES sections\(id\),\n/, '');

// 3. Remove section_id from student_enrollment_history
content = content.replace(/    section_id UUID REFERENCES sections\(id\),\n/, '');

// 4. Remove section_id from syllabus_progress
content = content.replace(/    section_id UUID REFERENCES sections\(id\) ON DELETE CASCADE,\n/, '');
content = content.replace(/    UNIQUE\(course_id, section_id, topic_id\)/, '    UNIQUE(course_id, topic_id)');

// 5. Remove section_id from attendance
content = content.replace(/    section_id UUID REFERENCES sections\(id\),\n/, '');

// 6. Remove section_id from attendance_summary
content = content.replace(/    section_id UUID REFERENCES sections\(id\),\n/, '');

// 7. Remove section_id from report_cards
content = content.replace(/    section_id UUID REFERENCES sections\(id\),\n/, '');

// 8. Add photo_url to students
content = content.replace(/    blood_group VARCHAR\(10\),/, '    blood_group VARCHAR(10),\n    photo_url TEXT,');

// 9. Add student_fees table before syllabus
const feesTable = `
-- =====================================================
-- STUDENT FEES
-- =====================================================
CREATE TABLE student_fees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    fee_month DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'unpaid' CHECK (status IN ('paid', 'unpaid', 'late')),
    payment_date TIMESTAMP,
    marked_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(student_id, fee_month)
);

`;
content = content.replace(/-- =====================================================\n-- SYLLABUS & CURRICULUM/, feesTable + '-- =====================================================\n-- SYLLABUS & CURRICULUM');

// 10. Update Views
content = content.replace(/CREATE VIEW vw_student_details AS.*?LEFT JOIN campuses c ON s\.campus_id = c\.id;/s, 
`CREATE VIEW vw_student_details AS
SELECT 
    s.*,
    g.name as grade_name,
    g.code as grade_code,
    c.name as campus_name,
    c.code as campus_code,
    EXTRACT(YEAR FROM AGE(s.date_of_birth)) as age
FROM students s
LEFT JOIN grades g ON s.current_grade_id = g.id
LEFT JOIN campuses c ON s.campus_id = c.id;`);

content = content.replace(/CREATE VIEW vw_current_attendance_stats AS.*?GROUP BY s\.campus_id, s\.current_grade_id, s\.current_section_id, a\.attendance_date;/s,
`CREATE VIEW vw_current_attendance_stats AS
SELECT 
    s.campus_id,
    s.current_grade_id,
    a.attendance_date,
    COUNT(*) as total_students,
    SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) as present_count,
    SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) as absent_count,
    SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) as late_count,
    ROUND(SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END)::DECIMAL / COUNT(*) * 100, 2) as attendance_percentage
FROM attendance a
JOIN students s ON a.student_id = s.id
GROUP BY s.campus_id, s.current_grade_id, a.attendance_date;`);

// 11. Remove indexes
content = content.replace(/CREATE INDEX idx_students_section ON students\(current_section_id\);\n/, '');
content = content.replace(/CREATE INDEX idx_attendance_section ON attendance\(section_id\);\n/, '');
content = content.replace(/CREATE INDEX idx_syllabus_progress_section ON syllabus_progress\(section_id\);\n/, '');

// 12. Remove triggers
content = content.replace(/CREATE TRIGGER update_sections_updated_at BEFORE UPDATE ON sections FOR EACH ROW EXECUTE FUNCTION update_updated_at_column\(\);\n/, '');

fs.writeFileSync(schemaPath, content, 'utf8');
console.log("01_schema.sql updated successfully");

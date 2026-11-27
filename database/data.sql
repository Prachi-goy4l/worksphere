-- Sample data for WorkSphere PMS (same data Spring Boot seeds automatically on first start).
-- Only run this on an EMPTY database, after schema.sql.
USE worksphere_pms;

INSERT INTO projects (id, project_name, members, description, start_date, deadline, status) VALUES
  ('1', 'Project Management System', NULL, 'Develop a web-based project management system using HTML, CSS and JavaScript.', '2026-08-20', '2026-09-20', 'In Progress'),
  ('2', 'Website Development', NULL, 'Design and develop a responsive company website.', '2026-09-01', '2026-10-01', 'Not Started'),
  ('3', 'alpha', 'abc', 'skdkklx', '2026-10-14', '2026-10-29', 'In Progress');

INSERT INTO users (id, name, email, password, role) VALUES
  ('1', 'Admin User', 'admin@example.com', 'admin123', 'Manager'),
  ('2', 'Saumya Singla', 'saumya.singla26@gmail.com', 'Saumya123', 'Employee'),
  ('3', 'Prachi', 'prachi12@gmail.com', 'password12', 'Employee'),
  ('4', 'Prachi Bhardwaj', 'prachi@gmail.com', 'prachi123', 'Employee'),
  ('5', 'prachi', 'prachii2713@gmail.com', '123456', 'Employee');

INSERT INTO user_projects (user_id, project_id) VALUES
  ('2', '2'),
  ('3', '2'),
  ('4', '1'),
  ('4', '2');

INSERT INTO team_members (id, user_id, name, email, role, department, project_name, project_id) VALUES
  ('1', NULL, 'Diya Patel', 'diya@example.com', 'Frontend Developer', 'Development', 'Project Management System', '1'),
  ('2', NULL, 'Kabir Mehta', 'kabir@example.com', 'Backend Developer', 'Development', 'Project Management System', '1'),
  ('3', '3', 'Prachi', 'prachi123@gmail.com', 'Data Analyst', 'Analysis', 'Website Development', '2'),
  ('4', '4', 'prachi', 'prachii@gmail.com', 'developer', 'ca', 'Website Development', '1'),
  ('5', '2', 'Saumya', 'saumya123@gmail.com', 'Front End Developer', 'CA', 'Website Development', '2');

INSERT INTO team_member_projects (team_member_id, project_id) VALUES
  ('1', '1'),
  ('2', '1'),
  ('3', '2'),
  ('4', '1'),
  ('4', '2'),
  ('5', '2');

INSERT INTO tasks (id, task_name, description, assigned_to, assigned_to_user_id, project_id, priority, deadline, status) VALUES
  ('1', 'Set up database schema', 'Define the tables and relationships required by the project management system.', 'Diya Patel', NULL, '1', 'High', '2026-09-08', 'To Do'),
  ('2', 'Review authentication flow', 'Test login and signup validation and document any issues.', 'Kabir Mehta', NULL, '1', 'Low', '2026-09-01', 'Completed'),
  ('3', 'task2', 'alsdoiqhendoasncowwnwocieq', 'Diya Patel', NULL, '1', 'High', '2026-10-30', 'To Do'),
  ('4', 'deployment', 'deploy the project on time', 'Prachi', '4', '1', 'High', '2026-10-29', 'To Do');

INSERT INTO meetings (id, title, project_id, project_name, meeting_date, meeting_time, duration, agenda, link, organizer_id, organizer_email, organizer_name, status, created_at) VALUES
  ('1', 'Project Management System Review', '1', 'Project Management System', '2026-10-20', '10:00', 60, 'Review project progress, database integration, and pending tasks.', 'https://meet.google.com/abc-defg-hij', '1', 'admin@example.com', 'Admin User', 'Scheduled', '2026-10-15 09:00:00.000'),
  ('2', 'Website Development Planning', '2', 'Website Development', '2026-10-22', '14:00', 45, 'Discuss website layout, development tasks, and project deadlines.', 'https://meet.google.com/xyz-abcd-efg', '1', 'admin@example.com', 'Admin User', 'Scheduled', '2026-10-15 09:30:00.000'),
  ('3', 'Task Progress Discussion', '1', 'Project Management System', '2026-10-10', '11:00', 30, 'Review completed tasks and discuss pending work.', NULL, '1', 'admin@example.com', 'Admin User', 'Completed', '2026-10-08 08:00:00.000');

INSERT INTO meeting_attendee_ids (meeting_id, pos, attendee_id) VALUES
  ('1', 0, '4'),
  ('2', 0, '2'),
  ('2', 1, '3'),
  ('3', 0, '4');

INSERT INTO meeting_attendee_emails (meeting_id, pos, attendee_email) VALUES
  ('1', 0, 'prachi@gmail.com'),
  ('2', 0, 'saumya.singla26@gmail.com'),
  ('2', 1, 'prachi12@gmail.com'),
  ('3', 0, 'prachi@gmail.com');

INSERT INTO meeting_requests (id, title, agenda, project_id, project_name, requester_id, requester_email, requester_name, manager_id, manager_email, preferred_date, preferred_time, status, reviewed_by_id, reviewed_at, created_at) VALUES
  ('1', 'Website Design Discussion', 'Discuss homepage design and review the proposed color scheme.', '2', 'Website Development', '2', 'saumya.singla26@gmail.com', 'Saumya Singla', '1', 'admin@example.com', '2026-10-24', '11:00', 'approved', '1', '2026-10-15 08:02:18.401', '2026-10-15 10:00:00.000'),
  ('2', 'Project Task Review', 'Review the remaining development tasks and discuss blockers.', '1', 'Project Management System', '4', 'prachi@gmail.com', 'Prachi Bhardwaj', '1', 'admin@example.com', '2026-10-25', '15:00', 'pending', NULL, NULL, '2026-10-15 10:30:00.000'),
  ('3', 'Website Progress Update', 'Share the current progress and confirm the next development milestones.', '2', 'Website Development', '3', 'prachi12@gmail.com', 'Prachi', '1', 'admin@example.com', '2026-10-26', '12:00', 'approved', NULL, NULL, '2026-10-14 09:00:00.000'),
  ('4', 'ljhnoihn', 'kjhnin', '1', 'Project Management System', '4', 'prachi@gmail.com', 'Prachi Bhardwaj', '1', 'admin@example.com', '2026-10-31', '07:08', 'pending', NULL, NULL, '2026-10-21 06:03:09.759');

INSERT INTO notifications (id, recipient_id, recipient_email, title, message, type, related_id, is_read, created_at) VALUES
  ('1', '1', 'admin@example.com', 'New Meeting Request', 'Saumya Singla requested a meeting: Website Design Discussion.', 'meeting_request', '1', 0, '2026-10-15 10:00:00.000'),
  ('2', '1', 'admin@example.com', 'New Meeting Request', 'Prachi Bhardwaj requested a meeting: Project Task Review.', 'meeting_request', '2', 0, '2026-10-15 10:30:00.000'),
  ('3', '2', 'saumya.singla26@gmail.com', 'Meeting Scheduled', 'A meeting has been scheduled: Website Development Planning.', 'meeting_scheduled', '2', 0, '2026-10-15 09:30:00.000'),
  ('4', '4', 'prachi@gmail.com', 'Meeting Completed', 'Task Progress Discussion is marked as completed.', 'meeting_completed', '3', 1, '2026-10-10 12:00:00.000'),
  ('5', '2', 'saumya.singla26@gmail.com', 'Meeting request approved', 'Your meeting request "Website Design Discussion" was approved.', 'meeting_request_update', '1', 0, '2026-10-15 08:02:18.421'),
  ('6', '1', 'admin@example.com', 'Meeting request from Prachi Bhardwaj', 'Prachi Bhardwaj requested a meeting about "ljhnoihn".', 'meeting_request', '4', 0, '2026-10-21 06:03:09.793');

INSERT INTO notes (id, project_id, project_name, title, content, category, is_pinned, created_by, created_by_name, created_at, updated_at) VALUES
  ('1', '1', 'Project Management System', 'Project Requirements', 'Develop a web-based project management system using HTML, CSS, JavaScript, and JSON Server. Include authentication, project dashboards, task management, team management, meetings, and notifications.', 'Requirements', 0, '4', 'Prachi Bhardwaj', '2026-10-20 09:00:00.000', '2026-10-20 09:00:00.000'),
  ('2', '1', 'Project Management System', 'Database Integration', 'Use JSON Server to store projects, tasks, team members, meetings, meeting requests, notifications, and project notes. Every note must be associated with its project using projectId.', 'Technical', 0, '1', 'Admin User', '2026-10-20 10:30:00.000', '2026-10-20 10:30:00.000'),
  ('3', '2', 'Website Development', 'Website Design Ideas', 'Create a responsive company website. Finalize the homepage layout, navigation, typography, color palette, and mobile-friendly components before development.', 'Design', 0, '2', 'Saumya Singla', '2026-10-20 11:00:00.000', '2026-10-20 11:00:00.000'),
  ('4', '2', 'Website Development', 'Development Presentation', 'Project presentation and development documents for the Website Development team.', 'Documentation', 0, '3', 'Prachi', '2026-10-20 11:15:00.000', '2026-10-20 11:15:00.000');

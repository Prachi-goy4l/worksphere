package com.worksphere.pms.model;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Entity
@Table(name = "meetings")
public class Meeting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "title", length = 255, nullable = false)
    private String title;

    @ManyToOne
    @JoinColumn(name = "project_id")
    private Project project;

    @Column(name = "project_name", length = 255)
    private String projectName;

    @Column(name = "meeting_date")
    private LocalDate meetingDate;

    @Column(name = "meeting_time")
    private LocalTime meetingTime;

    @Column(name = "duration")
    private Integer duration;

    @Column(name = "agenda", length = 2000)
    private String agenda;

    @Column(name = "link", length = 500)
    private String link;

    @Column(name = "organizer_id")
    private Long organizerId;

    @Column(name = "organizer_email", length = 255)
    private String organizerEmail;

    @Column(name = "organizer_name", length = 255)
    private String organizerName;

    @Column(name = "status", length = 30)
    private String status;

    @Column(name = "created_at")
    private Instant createdAt;

    @ElementCollection
    @CollectionTable(name = "meeting_attendee_ids", joinColumns = @JoinColumn(name = "meeting_id"))
    @OrderColumn(name = "pos")
    @Column(name = "attendee_id")
    private List<Long> attendeeIds = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "meeting_attendee_emails", joinColumns = @JoinColumn(name = "meeting_id"))
    @OrderColumn(name = "pos")
    @Column(name = "attendee_email")
    private List<String> attendeeEmails = new ArrayList<>();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public Project getProject() { return project; }
    public void setProject(Project project) { this.project = project; }

    public String getProjectName() { return projectName; }
    public void setProjectName(String projectName) { this.projectName = projectName; }

    public LocalDate getMeetingDate() { return meetingDate; }
    public void setMeetingDate(LocalDate meetingDate) { this.meetingDate = meetingDate; }

    public LocalTime getMeetingTime() { return meetingTime; }
    public void setMeetingTime(LocalTime meetingTime) { this.meetingTime = meetingTime; }

    public Integer getDuration() { return duration; }
    public void setDuration(Integer duration) { this.duration = duration; }

    public String getAgenda() { return agenda; }
    public void setAgenda(String agenda) { this.agenda = agenda; }

    public String getLink() { return link; }
    public void setLink(String link) { this.link = link; }

    public Long getOrganizerId() { return organizerId; }
    public void setOrganizerId(Long organizerId) { this.organizerId = organizerId; }

    public String getOrganizerEmail() { return organizerEmail; }
    public void setOrganizerEmail(String organizerEmail) { this.organizerEmail = organizerEmail; }

    public String getOrganizerName() { return organizerName; }
    public void setOrganizerName(String organizerName) { this.organizerName = organizerName; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }

    public List<Long> getAttendeeIds() { return attendeeIds; }
    public void setAttendeeIds(List<Long> attendeeIds) { this.attendeeIds = attendeeIds; }

    public List<String> getAttendeeEmails() { return attendeeEmails; }
    public void setAttendeeEmails(List<String> attendeeEmails) { this.attendeeEmails = attendeeEmails; }

}

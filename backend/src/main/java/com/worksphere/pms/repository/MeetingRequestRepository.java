package com.worksphere.pms.repository;

import com.worksphere.pms.model.MeetingRequest;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MeetingRequestRepository extends JpaRepository<MeetingRequest, Long> {
}

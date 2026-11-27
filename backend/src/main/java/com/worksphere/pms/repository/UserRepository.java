package com.worksphere.pms.repository;

import com.worksphere.pms.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {
}

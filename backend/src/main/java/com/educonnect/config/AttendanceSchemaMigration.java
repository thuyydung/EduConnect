package com.educonnect.config;

import jakarta.annotation.PostConstruct;
import org.springframework.boot.sql.init.dependency.DependsOnDatabaseInitialization;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;

@Component
@DependsOnDatabaseInitialization
public class AttendanceSchemaMigration {
    private final DataSource dataSource;
    private final TransactionTemplate transactions;

    public AttendanceSchemaMigration(DataSource dataSource, TransactionTemplate transactions) {
        this.dataSource = dataSource;
        this.transactions = transactions;
    }

    @PostConstruct
    void migrate() {
        var script = new ClassPathResource("db/migration/008_attendance.sql");
        transactions.executeWithoutResult(status -> new ResourceDatabasePopulator(script).execute(dataSource));
    }
}

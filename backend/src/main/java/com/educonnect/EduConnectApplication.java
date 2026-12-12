package com.educonnect;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class EduConnectApplication {
    public static void main(String[] args) {
        if (System.getProperty("os.name", "").toLowerCase().contains("win")
            && System.getProperty("javax.net.ssl.trustStoreType") == null) {
            System.setProperty("javax.net.ssl.trustStoreType", "Windows-ROOT");
        }
        SpringApplication.run(EduConnectApplication.class, args);
    }
}

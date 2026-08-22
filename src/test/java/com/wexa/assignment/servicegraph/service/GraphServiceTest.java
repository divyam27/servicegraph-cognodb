package com.wexa.assignment.servicegraph.service;

import com.wexa.assignment.servicegraph.exception.ResourceNotFoundException;
import com.wexa.assignment.servicegraph.model.ServiceDetail;
import com.wexa.assignment.servicegraph.repository.GraphRepository;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.*;

class GraphServiceTest {

    private final GraphRepository repository = mock(GraphRepository.class);
    private final GraphService service = new GraphService(repository);

    @Test
    void rejectsDepthGreaterThanFour() {
        assertThrows(
                IllegalArgumentException.class,
                () -> service.getBlastRadius("payment-service", 5)
        );
        verifyNoInteractions(repository);
    }

    @Test
    void returnsEmptyBlastRadiusForExistingLeafService() {
        ServiceDetail detail = new ServiceDetail(
                "api-gateway",
                "API Gateway",
                "Edge entry point",
                "CRITICAL",
                "Platform Reliability",
                List.of(),
                List.of()
        );

        when(repository.findService("api-gateway")).thenReturn(Optional.of(detail));
        when(repository.findBlastRadius("api-gateway", 3)).thenReturn(List.of());

        var result = service.getBlastRadius("api-gateway", 3);

        assertEquals("api-gateway", result.rootServiceId());
        assertEquals(0, result.impactedServices().size());
    }

    @Test
    void throwsWhenServiceDoesNotExist() {
        when(repository.findService("missing")).thenReturn(Optional.empty());

        assertThrows(
                ResourceNotFoundException.class,
                () -> service.getService("missing")
        );
    }
}

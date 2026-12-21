package com.tickettriage.ticket;

import static org.hamcrest.Matchers.hasSize;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.tickettriage.ratelimit.RateLimitExceededException;
import com.tickettriage.ratelimit.TicketCreationRateLimiter;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(TicketController.class)
class TicketControllerTest {

    @Autowired
    private MockMvc mvc;

    @MockitoBean
    private TicketService service;

    @MockitoBean
    private TicketCreationRateLimiter rateLimiter;

    @Test
    void createReturns201WithLocationHeader() throws Exception {
        when(service.create(any())).thenReturn(ticket(7L, "Charged twice"));

        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody("Charged twice", "Two charges this month")))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", "/api/tickets/7"))
                .andExpect(jsonPath("$.id").value(7))
                .andExpect(jsonPath("$.status").value("OPEN"));
    }

    @Test
    void createOverRateLimitReturns429WithRetryAfter() throws Exception {
        doThrow(new RateLimitExceededException(Duration.ofMinutes(30))).when(rateLimiter).checkAndRecord(any());

        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody("T", "D")))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().string("Retry-After", "1800"))
                .andExpect(jsonPath("$.detail").value("Too many tickets created from your network. Try again in 30 minute(s)."));

        verify(service, never()).create(any());
    }

    @Test
    void createWithBlankTitleReturns400WithFieldError() throws Exception {
        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody("  ", "Body")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.title").exists());
    }

    @Test
    void descriptionOverLimitReturns400() throws Exception {
        String tooLong = "x".repeat(Ticket.DESCRIPTION_MAX + 1);

        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody("T", tooLong)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.description").exists());
    }

    @Test
    void createRequiresPriorityAndValidAge() throws Exception {
        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"T\",\"customerName\":\"Ada\",\"customerAge\":200,\"description\":\"D\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.priority").exists())
                .andExpect(jsonPath("$.errors.customerAge").exists());

        verify(service, never()).create(any());
    }

    @Test
    void highPriorityIsRejected() throws Exception {
        mvc.perform(post("/api/tickets")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody("T", "D").replace("MEDIUM", "HIGH")))
                .andExpect(status().isBadRequest());
    }

    @Test
    void malformedJsonReturns400() throws Exception {
        mvc.perform(post("/api/tickets").contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unknownTicketReturns404ProblemDetail() throws Exception {
        when(service.get(42L)).thenThrow(new TicketNotFoundException(42L));

        mvc.perform(get("/api/tickets/42"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("Ticket 42 not found"));
    }

    @Test
    void listPassesFiltersToService() throws Exception {
        when(service.list(Status.OPEN, Priority.URGENT)).thenReturn(List.of(ticket(1L, "A")));

        mvc.perform(get("/api/tickets").param("status", "OPEN").param("priority", "URGENT"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void invalidEnumInQueryReturns400() throws Exception {
        mvc.perform(get("/api/tickets").param("status", "NOPE")).andExpect(status().isBadRequest());
    }

    @Test
    void statusUpdateRequiresStatus() throws Exception {
        mvc.perform(patch("/api/tickets/1/status").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors.status").exists());
    }

    @Test
    void unexpectedErrorReturns500WithoutInternals() throws Exception {
        when(service.get(1L)).thenThrow(new IllegalStateException("db password is hunter2"));

        mvc.perform(get("/api/tickets/1"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.detail").value("Something went wrong. Please try again."));
    }

    private static String createBody(String title, String description) {
        return "{\"title\":\"" + title + "\",\"customerName\":\"Ada\",\"customerAge\":72,"
                + "\"description\":\"" + description + "\",\"priority\":\"MEDIUM\"}";
    }

    private static Ticket ticket(Long id, String title) {
        Ticket ticket = new Ticket(title, "Fictional description");
        ticket.setCategory(Category.BILLING_INSURANCE);
        ticket.setPriority(Priority.MEDIUM);
        ReflectionTestUtils.setField(ticket, "id", id);
        return ticket;
    }
}

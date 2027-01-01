---
name: c4-model-maintenance
description: Use when adding, modifying, or reviewing C4 model elements — new subdomains, products, shared components, relationships, or views. Also use when asked to explore or document system architecture.
---

# C4 Model Maintenance

## Overview

Reference guide for maintaining the Common Platform C4 architecture model using LikeC4 DSL. Covers project conventions, syntax patterns, and workflows for adding or reviewing model elements.

## Project Structure

### Model Hierarchy

`hmcts` (organisation) → `cp` (system) → subdomains → products/shared-components → containers (microservices/UIs/datastores)

Element IDs use dot-notation: `hmcts.cp.{subdomain}.{product}.{component}`

### File Layout

```
src/
  _spec.c4                                    # Element kinds, relationship kinds, styles
  model.c4                                    # Common Platform (cp), inside the hmcts organisation
  model.people.c4                             # Actor definitions
  model.views.c4                              # Top-level views
  model-external-systems.c4                   # External systems
  subdomain-{name}/
    subdomain-{name}.c4                       # Subdomain definition (extends hmcts.cp)
    product-{name}.c4                         # Product definitions (extend subdomain)
    model.views.{name}.c4                     # Views for this subdomain
  shared-components/
    model.shared-components.c4                # Shared component definitions
```

## LikeC4 Syntax Patterns

### Extending the model

Products extend their parent subdomain:

```
model {
    extend hmcts.cp.{subdomain} {
        my-product = product {
            title 'My Product'
            summary 'What it does'

            // containers go here
        }
    }
}
```

### Element definitions

**Microservice:**
```
my-service = microservice {
    title 'My Service'
    technology 'Java EE'
    summary 'What it does'
    metadata {
        language 'Java'
        software-framework 'Java EE 8'
    }
    link https://github.com/hmcts/repo-name 'Repository'
}
```

**User interface:**
```
my-ui = user-interface {
    title 'My UI'
    technology 'Angular'
    summary 'What it provides'
    metadata {
        language 'TypeScript'
        software-framework 'Angular'
    }
    style {
        icon tech:angular
    }
    link https://github.com/hmcts/repo-name 'Repository'
}
```

**Datastore:**
```
my-database = datastore {
    title 'My Database'
    technology 'PostgreSQL'
    summary 'Stores events and entities'
    style {
        icon tech:postgresql
    }
}
```

### Organisations and external systems

An `organisation` groups the people and systems that belong to it. HMCTS contains Common Platform, HMCTS staff and other HMCTS systems. They are defined in `model-external-systems.c4` and `model.people.c4`.

```
laa = organisation 'Legal Aid Agency' {
    court-data-adaptor = external-system {
        title 'Court Data Adaptor'
        summary 'What it does with Common Platform'
    }
}
```

- **Name the system, not the organisation.** An `external-system` is the actual system we integrate with. Find its name in source code, API gateway settings or Confluence. Don't guess.
- **Relationships go to the system**, never the organisation: `this -> laa.court-data-adaptor 'sends filtered hearing results to'`.
- **`external-system` means outside Common Platform**, so HMCTS systems such as Libra use it too: `hmcts.libra`.
- Only add an organisation when we know who runs the system. Otherwise leave the system at the top level.
- **In views**, an organisation shows as a single box hiding its systems unless the view includes them by kind. Add `include element.kind = external-system <-> hmcts.cp.my-product`, and the same for `actor` where people outside HMCTS use the product. HMCTS itself gets no frame in product views, because everything in them is inside it.

### Relationship syntax

```
// Standard relationship
this -> target 'title'

// Relationship with kind
this -[auth]-> target 'title'

// Incoming relationship (defined inside the target)
source -> this 'title'

// With technology annotation
this -> target 'title' {
    technology 'JSON/HTTPS'
}
```

### View syntax

**System context view:**

Shows the product as a single box (no internal containers), surrounded by upstream/downstream subdomains and their products. Excludes cross-cutting relationship kinds that aren't the focus of this view.

```
view my-product-context of hmcts.cp.my-product {
    title '[System Context] My Product'
    include *
    where
        not (kind is application or kind is microservice or kind is functions or kind is datastore or kind is user-interface or kind is component)
    include hmcts.cp.my-subdomain._                       // sibling products in same subdomain
    include hmcts.cp.other-subdomain._                    // upstream/downstream subdomains
    include hmcts.cp.shared-components-subdomain._
        where kind is product
    exclude * -> *
    include * <-> hmcts.cp.my-product
    include element.kind = external-system <-> hmcts.cp.my-product   // named systems, framed by their organisation
    include element.kind = actor <-> hmcts.cp.my-product
    exclude * <-> *
        where kind is audit or kind is mi or kind is auth or kind is shared

    style hmcts.cp.other-subdomain.*, hmcts.cp.shared-components-subdomain.* {
        color secondary
    }
}
```

**Key rules for context views:**
- Filter out ALL container kinds including `component` — only products, subdomains, and actors should appear
- Include every subdomain that has relationships with the product
- Exclude cross-cutting relationship kinds (`audit`, `mi`, `auth`, `shared`) UNLESS the product IS that cross-cutting system. E.g. the Audit System context view should NOT exclude `[audit]` relationships since showing who sends audit data is the whole point. Same for MI System and `[mi]`.
- Style external subdomains as `color secondary` to visually distinguish them
- **Many partners:** when more than about six systems connect to the root, add `autoLayout LeftRight` straight after the title (container views too), so they stack down the page and the diagram stays readable in Confluence

**Container view:**

Shows the product's internal containers with relationships between them and to external systems. Include upstream subdomains so their products are visible alongside the internal containers.

```
view my-product-container-view of hmcts.cp.my-product {
    title '[Container View] My Product'
    include *
    include hmcts.cp.my-subdomain          // the root's own subdomain frame — must be explicit, see below
    exclude * -> *

    // Partners at product level (typed — no element enumeration)
    include element.kind = product <-> hmcts.cp.my-product._
    include element.kind = shared-component <-> hmcts.cp.my-product._
    include element.kind = external-system <-> hmcts.cp.my-product._
    include element.kind = actor <-> hmcts.cp.my-product._
    include hmcts.cp.my-product._ <-> hmcts.cp.my-product._    // IMPORTANT: shows internal relationships
    exclude * <-> *
        where kind is audit or kind is mi or kind is auth or kind is shared or kind is ui-link

    style hmcts.cp.my-subdomain-sibling-product, hmcts.cp.other-subdomain.* {
        color secondary
    }
}
```

When styling partners `color secondary`, target the partner *products* only (`hmcts.cp.other-subdomain.*`, or the sibling product by name) — never the subdomain frames themselves, which must keep their own palette colour from `_spec.c4`.

**Key rules for container views:**
- The `include product._ <-> product._` line is essential — without it, internal relationships between containers (e.g. UI → microservice) will not appear
- Apply the same cross-cutting exclusion logic as context views (don't exclude the system's own kind)
- **Untangling a crowded view:** try this before laying a view out by hand, because saved layouts go out of date when the model changes. Put the boxes in three columns with rank rules at the end of the view:
  ```
  autoLayout LeftRight 100 60    // gaps between columns, and between boxes in a column

  rank source { hmcts.cp.partner-a, hmcts.cp.partner-b, some-external-system }     // first column: what uses the system
  rank sink { hmcts.cp.reference-data-system, hmcts.cp.my-product.my-database }    // last column: what it depends on
  ```
  Anything not listed falls in between, so add new partners to the right list. Don't use `rank same` for this: it only allows boxes with the same parent. See `users-and-groups-system-container-view`.
- **The Users and Groups views are an exception (context and container):** they leave out the individual `[auth]` relationships, because nearly every product has one. A single stacked box, `hmcts.cp.other-products`, stands for the products that only check access. To list those products, search the model for `-[auth]-> hmcts.cp.users-and-groups`.
- **Placeholders:** `hmcts.cp.other-products` is of kind `placeholder`, not a real product. Never include it in another view unless that view needs the same treatment; a test lists the views allowed to show one. Don't add relationships to it other than the ones it summarises.
- Exclude `[ui-link]` relationships (browser navigation between UIs) — they are entry-point context, not container-level integration
- **Partner granularity convention: product level.** In both context and container views, outside partners appear as *products* (or shared-components / external systems / actors) — never as their leaf services. The typed relationship includes above achieve this without enumerating elements: `element.kind = product <-> product._` matches relationships of the products' *descendants* too, rolling every edge up to the product box. Service-level partner detail belongs in *component* views only.
- **How LikeC4 draws frames** (needed to reason about these views): a node appears only if some predicate includes it, and it nests under its *closest included ancestor*, skipping un-included levels. `include *` and relationship wildcards auto-add each partner at its outermost group **unless that group is an ancestor of the view root** — those are skipped by the inclusion policy (not a renderer limitation). So other-subdomain products get their subdomain frame for free, while the root's own subdomain frame must be included explicitly (`include hmcts.cp.my-subdomain`) — do this in every container view so all partner products render symmetrically inside subdomain frames.
- Older views (Advocate Portal, Work Management, Case Management) still include specific leaf services from other products; migrate them to the typed product-level pattern when touching them

**Component view:**

Decomposes one microservice into `component` children derived from its source code (packages/classes: controllers, schedulers, task pipelines, clients, storage adapters). Partners appear at *container* level — one level deeper than the container view — framed by their owning products. Reference example: `case-document-knowledge-service-component-view`.

```
view my-service-component-view of hmcts.cp.my-product.my-service {
    title '[Component View] My Service'
    include *
    include hmcts.cp.my-product                   // own product frame around the service, sibling UIs, and datastores

    // Partners at container level, framed by their products
    include hmcts.cp.other-product                // partner product frame (auto-added only if include * rolled a partner up to it)
    include hmcts.cp.other-product.their-service  // the partner container itself
    include hmcts.cp.users-and-groups-system      // frames for the cross-cutting partners
    include hmcts.cp.audit-system
    exclude hmcts.cp.other-subdomain              // remove partner nodes that include * auto-added at subdomain level
    exclude hmcts.cp.shared-components-subdomain  // ditto for the cross-cutting partners' subdomains
    exclude hmcts.cp.opami-subdomain
    exclude hmcts.cp.other-product.their-service <-> hmcts.cp.third-product.other-partner   // drop partner-to-partner edges — noise
    exclude * <-> *
        where kind is audit or kind is mi or kind is auth or kind is shared or kind is ui-link

    // Re-include this service's own cross-cutting relationships (partners' cross-cutting edges stay hidden)
    include hmcts.cp.my-product.my-service <-> hmcts.cp.users-and-groups
    include hmcts.cp.my-product.my-service <-> hmcts.cp.audit-system.audit-message-broker

    style hmcts.cp.other-product.*, hmcts.cp.users-and-groups-system.*, hmcts.cp.audit-system.* {
        color secondary
    }
}
```

**Key rules for component views:**
- **Model the components first, from source.** Every `component` must have a `technology` property (validated by tests). Give each a `summary` of its responsibility.
- **Decompose the microservice's relationships onto its components** and remove the duplicated microservice-level `this ->` relationships — edges still roll up correctly in container and context views (LikeC4 resolves each relationship endpoint to the most specific *visible* node, so a component→service edge renders as microservice→product where only those are shown). This includes `[auth]`/`[audit]`: attach them to the component that owns the inbound HTTP path (usually the REST API/controllers component), since the auth and audit servlet filters intercept inbound requests in front of the controllers — verify in the service's config which paths the filters cover (`authz.http` / `audit.http` sections).
- Retarget inbound relationships to the right component too (e.g. UI → the service's `rest-api` component, not the microservice).
- `include *` on a component view brings in the root's components, their internal edges, and directly-related elements — but partners arrive rolled up to their outermost group (subdomain or product). Exclude those rolled-up nodes and include the leaf containers plus their product frames explicitly.
- **Cross-cutting relationships ARE shown on component views** (unlike context/container views) — the service's own `[auth]`/`[audit]` edges render from the component that owns the inbound HTTP path (see above). Predicate order makes this selective: the blanket `exclude * <-> * where kind is audit or ...` removes ALL cross-cutting edges (including the visible partners' own audit/auth noise), then later `include my-service <-> partner` lines re-add only this service's edges — later predicates override earlier ones, and referencing the *service* in the re-include still matches its components' edges (FqnRef endpoints match the element or any descendant, resolving to the deepest visible node).
- Partner containers get `color secondary` (via `hmcts.cp.other-product.*`); product frames keep their palette colour, same rule as container views.
- Sibling containers of the same product (UI, datastore) are not partners — leave them their natural colour.

## Relationship Conventions

### Title format

Titles fill a sentence: **"A title B"**. The title is the part between source and target.

- First letter always lowercase
- Should read as natural language
- Examples:
  - `this -> hearing-service 'manages hearings using'`
  - `this -> hmcts.cp.reference-data-system.reference-data 'looks up reference data from'`
  - `this -> darts 'sends hearing events and court lists to'`

### Descriptions

When a relationship has a description, write it in business language:
- "Retrieves result definitions, enforcement areas, and prosecutors"
- NOT "queries REST endpoint for reference data entities"

### Relationship kinds

Defined in `_spec.c4`. Use these for specific shared component integrations:

| Kind | Target | Title pattern |
|------|--------|---------------|
| `[auth]` | `hmcts.cp.users-and-groups` | `makes authorisation decisions using` |
| `[audit]` | `hmcts.cp.audit-system.audit-message-broker` | `sends data to` |
| `[notify]` | `hmcts.cp.notification-notify` | `sends notifications using` |
| `[ui-link]` | another `user-interface` | `opens ... in` — browser navigation between UIs (a hyperlink/tab, not an API call). Exclude from container views (`kind is ui-link`); keep in context views to show entry points |
| `[mi]` | MI system services | `sends data to` |

### JEE/Wildfly framework interceptors

Every microservice using the CPP JEE/Wildfly framework automatically gets two relationships via framework interceptors (`LocalAuditInterceptor` and `LocalAccessControlInterceptor`):

```
this -[auth]-> hmcts.cp.users-and-groups 'makes authorisation decisions using'
this -[audit]-> hmcts.cp.audit-system.audit-message-broker 'sends data to'
```

Always add these when defining a Java EE microservice.

**Audit interceptor details:**
- Audit is enabled by default on command-api, query-api, and event-api layers (configurable via JNDI)
- Some services override the command API interceptor chain for file uploads (e.g. Progression, Staging Prosecutors) — they omit audit on commands but still send via query/event APIs. These should still get the `[audit]` relationship.
- The `system-id-mapper` sends audit data, but it's filtered out during Fabric Lakehouse ingestion as it's not useful for forensic audit.

**Spring Boot microservices** do NOT automatically get audit or auth — both depend on optional libraries, so check `build.gradle`:
- Add `[audit]` if the service uses the `cp-audit-filter` / `cp-audit-filter-springboot` library.
- Add `[auth]` if the service uses the `cp-auth-rules-filter` library. Its `HttpAuthzFilter` fetches the logged-in user's groups and permissions from the Users & Groups query API (`authz.http.identity-url-template` in config points at `/usersgroups-query-api/.../logged-in-user/permissions`) and evaluates Drools rules (`src/main/resources/acl/*.drl`) against them per request — functionally equivalent to the JEE access-control interceptor. A Spring Boot service using neither library gets neither relationship.

### Granularity rules

- **Container-level over product-level**: When container detail exists, define relationships on specific containers, not the product
- **Actor relationships target UIs**: Actors interact through specific UI containers, not at product level
- **Remove product-level relationships** once they have been decomposed to container level

## Source Code Verification Workflow

When adding relationships for a product, consider verifying against the actual source code in GitHub repos. This avoids guessing based on patterns from other products. Use `gh` CLI (not the GitHub MCP plugin) to explore repos.

**Finding repos:**
```bash
gh search repos --owner hmcts "keyword" --match name --json name,description
```

**Reading files from repos:**
```bash
gh api repos/hmcts/{repo}/contents/{path} --jq '.content' | base64 -d
gh api repos/hmcts/{repo}/contents/{directory} --jq '.[].name'
```

**Searching code across the org:**
```bash
gh search code "pattern" --owner hmcts --json repository,path
gh search code "pattern" --repo hmcts/{repo} --json path
```

**For Java EE microservices, check:**
- `pom.xml` — Maven dependencies reveal which other services are called (look for `*-query-api`, `*-command-api` artifacts)
- `*InterceptorChainProvider.java` — Custom interceptor chains may override default audit/auth behaviour
- REST client definitions (often generated from RAML)
- JMS/ActiveMQ topic subscriptions in event source config
- Datasource configuration (standalone XML or resource descriptors)
- Liquibase migrations for database schema

**For Spring Boot microservices, check:**
- `application.yaml` — Service base URLs, paths, and integrations reveal all downstream dependencies
- `build.gradle` — Check for `cp-audit-filter` dependency (audit) and other CP libraries
- Service classes (`*Service.java`) — REST client calls to other CP services
- Config classes (`*Config.java`) — Bean definitions for external service clients

**For Angular UIs, check:**
- Service files (`*.service.ts`) for HTTP calls to backend APIs
- `package.json` for `@cpp/*` shared library dependencies
- App routes for feature modules
- Environment/config files for API base URLs

**For Node.js Azure Functions (Azure Durable Functions), check:**
- `pom.xml` in the `azure-functions/` directory — `frontend-maven-plugin` pins the Node.js version (`<nodeVersion>`)
- File extensions (`.js` vs `.ts`) and presence of `tsconfig.json` to determine actual language
- Orchestrator files (`*Handler/index.js` or `*Orchestrator/index.js`) — these define the activity pipeline and reveal the full sequence of operations
- Activity files (`*/index.js`) — each activity may make HTTP calls to other services via environment variables like `*_CONTEXT_API_BASE_URI`
- Shared utilities (e.g. `HearingResultedCacheQuery`) — typically read from Redis first, then fall back to a query API on cache miss
- `host.json` — Durable Task hub configuration and extension bundles
- Test fixtures (`test/*.json`) — often reveal payload structures and recipient data that clarify business purpose
- Note: multiple function apps may live in a single monorepo under separate directories

**Tracing document lifecycle across services:**
When a function app submits data to a service like Progression for document generation, trace the full chain to understand what happens downstream. The function app's C4 description should capture the end-to-end outcome (e.g. "aggregated into a daily PDF and emailed to YOTs"), not just "sends data to Progression". Check:
- What the receiving service does with the payload (aggregation? immediate processing?)
- Whether it calls Document Generator (Docmosis templates) for PDF rendering
- Whether it calls Notification Notify / GOV.UK Notify for email distribution
- Who the recipients are (from subscription/test data)

**What to look for:**
- Database connections (datasource config)
- REST/HTTP calls to other services
- JMS/ActiveMQ topics and queues
- Shared libraries (`@cpp/*` npm packages, Maven dependencies)
- External system integrations (SOAP, XML generation)

## Confluence as Architecture Source

The Atlassian MCP can read Confluence pages for architecture context not visible in code (data flow designs, pipeline documentation, BFF designs, decommission plans). Use when modelling new or redesigned systems:
- Read team home pages for architecture overviews
- Explore child pages under "Architecture" sections for technical designs
- Look for data flow descriptions, sequence diagrams (in text), and pipeline documentation

## Validation

After making changes, always run:

```bash
npm run build    # Build static site — checks for syntax errors
npm run test     # Run model validation tests
```

### Fixing layout drift

When adding new elements or relationships, affected views will show a "layout drift detected" warning during build. This means the view's saved layout is out of date and new elements won't appear on the diagram until re-laid out.

**Before committing**, ask the user to:
1. Open the dev server (`npm run dev`)
2. Navigate to each affected view
3. Re-layout the diagram so new elements are positioned correctly
4. Save the updated layout

This is especially important when adding new elements (datastores, microservices, etc.) — they will be invisible on the published site until the layout is updated.

## Common Mistakes

| Mistake | Fix |
|---------|-----|
| Container view missing internal relationships | Add `include product._ <-> product._` |
| Relationships defined at product level when containers exist | Move to specific containers |
| Actors pointing to product instead of UI | Point to the specific `user-interface` element |
| Missing auth/audit on microservices | Add `[auth]` and `[audit]` relationships |
| Technical relationship titles | Use business language that reads as a sentence |
| Uppercase first letter in relationship title | Always lowercase |
| Guessing relationships from other products | Verify against actual source code |

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "Konserku API",
    version: "1.0.0",
    description:
      "REST API platform tiket konser. Endpoint terproteksi menggunakan cookie session atau bearer access token. API menjalankan Modular Monolith dengan otorisasi berbasis role dan permission.",
  },
  servers: [{ url: "/api", description: "API server" }],
  components: {
    securitySchemes: {
      sessionCookie: { type: "apiKey", in: "cookie", name: "session" },
      bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" },
    },
    schemas: {
      Error: {
        type: "object",
        required: ["error"],
        properties: {
          error: { type: "string" },
          code: { type: "string" },
          request_id: { type: "string", format: "uuid" },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: {
        summary: "Health check dan koneksi database",
        responses: { "200": { description: "API sehat" } },
      },
    },
    "/auth/register": {
      post: { summary: "Membuat akun pengunjung", responses: { "201": { description: "Akun dibuat" } } },
    },
    "/auth/login": {
      post: { summary: "Login dan membuat session", responses: { "200": { description: "Login berhasil" } } },
    },
    "/auth/refresh": {
      post: { summary: "Memutar refresh token", responses: { "200": { description: "Session diperbarui" } } },
    },
    "/auth/logout": {
      post: { summary: "Mengakhiri session", responses: { "200": { description: "Logout berhasil" } } },
    },
    "/auth/me": {
      get: {
        summary: "Mendapatkan akun dan permission session saat ini",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Data akun" }, "401": { description: "Tidak terautentikasi" } },
      },
    },
    "/events": {
      get: {
        summary: "Mencari dan memfilter konser",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          { name: "city", in: "query", schema: { type: "string" } },
          { name: "category", in: "query", schema: { type: "string" } },
          { name: "dateFrom", in: "query", schema: { type: "string", format: "date" } },
          { name: "dateTo", in: "query", schema: { type: "string", format: "date" } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 48 } },
        ],
        responses: { "200": { description: "Halaman daftar konser dan metadata pagination" } },
      },
      post: {
        summary: "Membuat konser",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "201": { description: "Konser dibuat" }, "403": { description: "Permission ditolak" } },
      },
    },
    "/events/home": {
      get: { summary: "Konten homepage", responses: { "200": { description: "Konser dan banner" } } },
    },
    "/events/{slug}": {
      get: {
        summary: "Detail konser dan kategori tiket",
        parameters: [{ name: "slug", in: "path", required: true, schema: { type: "string" } }],
        responses: {
          "200": { description: "Detail konser" },
          "404": { description: "Konser tidak ditemukan" },
        },
      },
    },
    "/orders/quote": {
      post: {
        summary: "Menghitung total checkout",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: {
          "200": { description: "Rincian harga" },
          "400": { description: "Checkout tidak valid" },
        },
      },
    },
    "/orders": {
      post: {
        summary: "Membuat pesanan dan sesi pembayaran",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: {
          "201": { description: "Pesanan dibuat" },
          "409": { description: "Kuota tidak tersedia" },
        },
      },
    },
    "/orders/webhook": {
      post: {
        summary: "Notifikasi pembayaran Midtrans (signature verified)",
        responses: { "200": { description: "Notifikasi diproses" } },
      },
    },
    "/orders/mine": {
      get: {
        summary: "Riwayat pesanan pengguna",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Daftar pesanan" } },
      },
    },
    "/tickets/mine": {
      get: {
        summary: "E-ticket pengguna",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Daftar tiket dengan status" } },
      },
    },
    "/tickets/check-in": {
      post: {
        summary: "Validasi QR dan check-in sesuai event assignment",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: {
          "200": { description: "Tiket tervalidasi" },
          "403": { description: "Assignment atau permission ditolak" },
        },
      },
    },
    "/support/mine": {
      get: {
        summary: "Daftar support ticket pengguna",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Daftar support ticket" } },
      },
      post: {
        summary: "Membuat support ticket",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "201": { description: "Support ticket dibuat" } },
      },
    },
    "/admin/overview": {
      get: {
        summary: "Ringkasan dashboard sesuai permission",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: {
          "200": { description: "Ringkasan dashboard" },
          "403": { description: "Permission ditolak" },
        },
      },
    },
    "/admin/transactions": {
      get: {
        summary: "Daftar transaksi berhalaman",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        parameters: [
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
          { name: "status", in: "query", schema: { type: "string" } },
        ],
        responses: { "200": { description: "Daftar transaksi" } },
      },
    },
    "/admin/users": {
      get: {
        summary: "Daftar akun (Super Admin)",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: { "200": { description: "Daftar akun" }, "403": { description: "Permission ditolak" } },
      },
    },
    "/admin/payment-config": {
      get: {
        summary: "Membaca konfigurasi payment gateway",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: {
          "200": { description: "Konfigurasi dan status Midtrans" },
          "403": { description: "Permission ditolak" },
        },
      },
      patch: {
        summary: "Mengaktifkan atau menonaktifkan payment gateway",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        responses: {
          "200": { description: "Konfigurasi diperbarui" },
          "403": { description: "Permission ditolak" },
        },
      },
    },
    "/admin/events/{id}/assignments": {
      get: {
        summary: "Melihat petugas yang ditugaskan ke konser",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": { description: "Daftar assignment" },
          "404": { description: "Konser tidak ditemukan" },
        },
      },
      put: {
        summary: "Mengganti assignment petugas konser",
        security: [{ sessionCookie: [] }, { bearerAuth: [] }],
        parameters: [{ name: "id", in: "path", required: true, schema: { type: "integer", minimum: 1 } }],
        responses: {
          "200": { description: "Assignment diperbarui" },
          "403": { description: "Permission ditolak" },
        },
      },
    },
  },
} as const;

document.addEventListener("DOMContentLoaded", () => {
    // =========================================
    // 1. INICIALIZACIÓN DE FIREBASE
    // =========================================
    const firebaseConfig = {
        apiKey: "AIzaSyB1LWmHvPzUTJS0_WyYYgahfbvor0gIhKM",
        authDomain: "d-tech-media-solutions.firebaseapp.com",
        projectId: "d-tech-media-solutions",
        storageBucket: "d-tech-media-solutions.firebasestorage.app",
        messagingSenderId: "600545708326",
        appId: "1:600545708326:web:f1eeaea6f0642e227ad9e7",
        measurementId: "G-CXMQ5MY034"
    };

    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }

    const auth = firebase.auth();
    const db = firebase.firestore();

    const ADMIN_EMAIL = "aldas.dillan.da@gmail.com";
    const WHATSAPP_NUMBER = "593962585121";

    let currentUser = null;
    let allProducts = [];

    // =========================================
    // 2. UTILIDADES (TOAST Y CARRITO LOCAL)
    // =========================================
    function showToast(message) {
        const toast = document.getElementById("toastNotification");
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add("show");
        setTimeout(() => toast.classList.remove("show"), 3400);
    }

    function getCart() {
        const cart = localStorage.getItem("dtech_cart");
        return cart ? JSON.parse(cart) : [];
    }

    function saveCart(cart) {
        localStorage.setItem("dtech_cart", JSON.stringify(cart));
        updateCartBadge();
    }

    function updateCartBadge() {
        const totalQty = getCart().reduce((sum, item) => sum + item.qty, 0);
        document.querySelectorAll("#navCartCount").forEach(el => el.textContent = totalQty);
    }

    updateCartBadge();

    // =========================================
    // 3. NAVEGACIÓN, MENÚ MÓVIL Y ANIMACIONES
    // =========================================
    const navbar = document.getElementById("navbar");
    if (navbar && !navbar.classList.contains("scrolled")) {
        window.addEventListener("scroll", () => {
            if (window.scrollY > 50) navbar.classList.add("scrolled");
            else navbar.classList.remove("scrolled");
        });
    }

    const menuToggle = document.getElementById("menuToggle");
    const navLinks = document.getElementById("navLinks");
    if (menuToggle && navLinks) {
        menuToggle.addEventListener("click", () => {
            navLinks.classList.toggle("open");
        });
    }

    // Carrusel Hero
    const slides = document.querySelectorAll(".slide");
    const dots = document.querySelectorAll(".dot");
    const prevBtn = document.querySelector(".prev");
    const nextBtn = document.querySelector(".next");
    let currentSlide = 0;
    let slideInterval;

    if (slides.length > 0) {
        function showSlide(index) {
            slides.forEach((s) => s.classList.remove("active"));
            dots.forEach((d) => d.classList.remove("active"));
            currentSlide = (index + slides.length) % slides.length;
            slides[currentSlide].classList.add("active");
            dots[currentSlide].classList.add("active");
        }
        function startAutoSlide() {
            slideInterval = setInterval(() => showSlide(currentSlide + 1), 6000);
        }
        nextBtn?.addEventListener("click", () => { showSlide(currentSlide + 1); clearInterval(slideInterval); startAutoSlide(); });
        prevBtn?.addEventListener("click", () => { showSlide(currentSlide - 1); clearInterval(slideInterval); startAutoSlide(); });
        dots.forEach((dot) => {
            dot.addEventListener("click", (e) => {
                showSlide(parseInt(e.target.getAttribute("data-slide")));
                clearInterval(slideInterval);
                startAutoSlide();
            });
        });
        startAutoSlide();
    }

    // Scroll Reveal
    const reveals = document.querySelectorAll(".reveal");
    if (reveals.length > 0) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) entry.target.classList.add("active");
            });
        }, { threshold: 0.12 });
        reveals.forEach((el) => observer.observe(el));
    }

    // =========================================
    // 4. ESTADO DE AUTENTICACIÓN EN TIEMPO REAL
    // =========================================
    auth.onAuthStateChanged((user) => {
        currentUser = user;
        const authNavBtn = document.getElementById("authNavBtn");
        const mobileAuthLink = document.getElementById("mobileAuthLink");
        const storeUserBanner = document.getElementById("storeUserBanner");

        if (user) {
            const isAdmin = user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
            const displayName = user.displayName || (isAdmin ? "Dillan (Admin)" : user.email.split("@")[0]);
            const label = isAdmin ? "Panel Admin" : displayName.split(" ")[0];

            if (authNavBtn) authNavBtn.textContent = label;
            if (mobileAuthLink) mobileAuthLink.textContent = label;
            if (storeUserBanner) {
                storeUserBanner.innerHTML = `Conectado como <strong>${displayName}</strong> (${user.email}) — Ya puedes agregar productos y generar tu orden.`;
            }
        } else {
            if (authNavBtn) authNavBtn.textContent = "Ingresar";
            if (mobileAuthLink) mobileAuthLink.textContent = "Iniciar Sesión";
            if (storeUserBanner) {
                storeUserBanner.textContent = "Inicia sesión con tu cuenta de cliente para agregar productos al carrito y generar tu orden.";
            }
        }

        // Si estamos en login.html, actualiza la vista del dashboard
        if (document.getElementById("authFormsContainer")) {
            renderAccountView();
        }
    });

    // =========================================
    // 5. TIENDA EN LÍNEA CON FIRESTORE (tienda.html)
    // =========================================
    const productsGrid = document.getElementById("productsGrid");
    if (productsGrid) {
        let selectedCategory = "Todos";
        let searchQuery = "";

        productsGrid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1/-1; text-align: center;">Cargando catálogo desde la nube...</p>`;

        // Escucha en tiempo real de la colección 'productos'
        db.collection("productos").orderBy("createdAt", "desc").onSnapshot((snapshot) => {
            allProducts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            renderStore();
        }, (error) => {
            console.error("Error leyendo productos:", error);
            productsGrid.innerHTML = `<p style="color: #f87171; grid-column: 1/-1; text-align: center;">Error al cargar el catálogo. Verifica las reglas de Firestore.</p>`;
        });

        function renderStore() {
            const filtered = allProducts.filter(p => {
                const matchCat = selectedCategory === "Todos" || p.category === selectedCategory;
                const matchSearch = (p.name || "").toLowerCase().includes(searchQuery) || (p.desc || "").toLowerCase().includes(searchQuery);
                return matchCat && matchSearch;
            });

            if (filtered.length === 0) {
                productsGrid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1/-1; text-align: center;">No hay productos publicados en esta categoría todavía.</p>`;
                return;
            }

            productsGrid.innerHTML = filtered.map(p => `
                <article class="product-card">
                    <a href="producto.html?id=${p.id}" style="display:block; color:inherit; text-decoration:none;">
                        <img src="${p.image || 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80'}" alt="${p.name}" class="product-img">
                    </a>
                    <div class="product-body">
                        <div class="product-meta">
                            <span class="card-badge" style="margin:0;">${p.category}</span>
                            <span class="product-stock ${p.stock <= 0 ? 'out' : ''}">
                                ${p.stock > 0 ? `Stock: ${p.stock}` : 'Agotado'}
                            </span>
                        </div>
                        <a href="producto.html?id=${p.id}" style="color:inherit; text-decoration:none;">
                            <h3>${p.name}</h3>
                        </a>
                        <p>${p.desc}</p>
                        <div class="product-footer">
                            <span class="product-price">$${Number(p.price).toFixed(2)}</span>
                            <button class="btn-add-cart" data-id="${p.id}" ${p.stock <= 0 ? 'disabled style="opacity:0.4;cursor:not-allowed;"' : ''}>
                                <span class="material-symbols-outlined" style="font-size:18px;">add_shopping_cart</span>
                                Agregar
                            </button>
                        </div>
                    </div>
                </article>
            `).join("");

            document.querySelectorAll(".btn-add-cart").forEach(btn => {
                btn.addEventListener("click", () => handleAddToCart(btn.getAttribute("data-id")));
            });
        }

        function handleAddToCart(productId) {
            if (!currentUser) {
                showToast("Debes iniciar sesión para comprar. Redirigiendo...");
                setTimeout(() => { window.location.href = "login.html"; }, 1200);
                return;
            }

            const product = allProducts.find(p => p.id === productId);
            if (!product || product.stock <= 0) return;

            const cart = getCart();
            const existing = cart.find(item => item.id === productId);
            if (existing) {
                if (existing.qty < product.stock) {
                    existing.qty += 1;
                } else {
                    showToast("Has alcanzado el stock máximo disponible.");
                    return;
                }
            } else {
                cart.push({ id: product.id, name: product.name, price: Number(product.price), qty: 1 });
            }

            saveCart(cart);
            renderCart();
            showToast(`"${product.name}" agregado al carrito.`);
        }

        document.querySelectorAll(".filter-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                selectedCategory = btn.getAttribute("data-category");
                renderStore();
            });
        });

        document.getElementById("storeSearchInput")?.addEventListener("input", (e) => {
            searchQuery = e.target.value.toLowerCase().trim();
            renderStore();
        });

        // Carrito lateral
        const cartDrawer = document.getElementById("cartDrawer");
        const cartOverlay = document.getElementById("cartOverlay");
        const openCartBtn = document.getElementById("openCartBtn");
        const closeCartBtn = document.getElementById("closeCartBtn");

        function toggleCart(open) {
            cartDrawer?.classList.toggle("open", open);
            cartOverlay?.classList.toggle("open", open);
            if (open) renderCart();
        }

        openCartBtn?.addEventListener("click", () => toggleCart(true));
        closeCartBtn?.addEventListener("click", () => toggleCart(false));
        cartOverlay?.addEventListener("click", () => toggleCart(false));

        function renderCart() {
            const container = document.getElementById("cartItemsContainer");
            const totalEl = document.getElementById("cartTotalAmount");
            if (!container || !totalEl) return;

            const cart = getCart();
            if (cart.length === 0) {
                container.innerHTML = `<p style="color: var(--text-muted); text-align:center; margin-top:2rem;">Tu carrito está vacío.</p>`;
                totalEl.textContent = "$0.00";
                return;
            }

            let total = 0;
            container.innerHTML = cart.map((item, idx) => {
                total += item.price * item.qty;
                return `
                    <div class="cart-item">
                        <div>
                            <strong style="display:block; font-size:0.95rem;">${item.name}</strong>
                            <span style="color: var(--accent-bright); font-size:0.85rem;">$${item.price.toFixed(2)} x ${item.qty}</span>
                        </div>
                        <button class="btn-sm btn-del" data-idx="${idx}">Quitar</button>
                    </div>
                `;
            }).join("");

            totalEl.textContent = `$${total.toFixed(2)}`;

            container.querySelectorAll(".btn-del").forEach(btn => {
                btn.addEventListener("click", () => {
                    const idx = parseInt(btn.getAttribute("data-idx"));
                    const updated = getCart();
                    updated.splice(idx, 1);
                    saveCart(updated);
                    renderCart();
                });
            });
        }

        // Guardar pedido en Firestore y abrir WhatsApp
        document.getElementById("checkoutWhatsappBtn")?.addEventListener("click", async () => {
            if (!currentUser) {
                window.location.href = "login.html";
                return;
            }
            const cart = getCart();
            if (cart.length === 0) {
                showToast("Agrega al menos un producto al carrito.");
                return;
            }

            let total = 0;
            const lines = cart.map(item => {
                const sub = item.price * item.qty;
                total += sub;
                return `- ${item.qty}x ${item.name} ($${sub.toFixed(2)})`;
            }).join("%0A");

            const clientName = currentUser.displayName || currentUser.email;

            try {
                await db.collection("pedidos").add({
                    clienteNombre: clientName,
                    clienteEmail: currentUser.email,
                    items: cart,
                    total: total,
                    estado: "Pendiente",
                    fecha: firebase.firestore.FieldValue.serverTimestamp()
                });
            } catch (err) {
                console.warn("No se pudo registrar en Firestore, continuando a WhatsApp:", err);
            }

            const msg = `Hola D-Tech Media Solutions, soy *${clientName}* (${currentUser.email}). Quisiera realizar el siguiente pedido:%0A%0A${lines}%0A%0A*Total estimado: $${total.toFixed(2)}*`;
            window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${msg}`, "_blank");
        });
    }

    // =========================================
    // 6. LOGIN, REGISTRO Y MODO ADMINISTRADOR (login.html)
    // =========================================
    const authFormsContainer = document.getElementById("authFormsContainer");
    const userDashboard = document.getElementById("userDashboard");

    if (authFormsContainer && userDashboard) {
        const tabLogin = document.getElementById("tabLogin");
        const tabRegister = document.getElementById("tabRegister");
        const loginForm = document.getElementById("loginForm");
        const registerForm = document.getElementById("registerForm");

        tabLogin.addEventListener("click", () => {
            tabLogin.classList.add("active");
            tabRegister.classList.remove("active");
            loginForm.classList.remove("hidden");
            registerForm.classList.add("hidden");
        });

        tabRegister.addEventListener("click", () => {
            tabRegister.classList.add("active");
            tabLogin.classList.remove("active");
            registerForm.classList.remove("hidden");
            loginForm.classList.add("hidden");
        });

        // Registro en Firebase Auth
        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const name = document.getElementById("regName").value.trim();
            const phone = document.getElementById("regPhone").value.trim();
            const email = document.getElementById("regEmail").value.trim().toLowerCase();
            const password = document.getElementById("regPassword").value;

            try {
                const cred = await auth.createUserWithEmailAndPassword(email, password);
                await cred.user.updateProfile({ displayName: `${name} (${phone})` });
                showToast("Cuenta creada con éxito en la nube.");
                renderAccountView();
            } catch (error) {
                if (error.code === "auth/email-already-in-use") showToast("Ese correo ya está registrado.");
                else if (error.code === "auth/weak-password") showToast("La contraseña debe tener al menos 6 caracteres.");
                else showToast("Error al registrar: " + error.message);
            }
        });

        // Inicio de sesión en Firebase Auth
        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("loginEmail").value.trim().toLowerCase();
            const password = document.getElementById("loginPassword").value;

            try {
                await auth.signInWithEmailAndPassword(email, password);
                const isAdmin = email === ADMIN_EMAIL.toLowerCase();
                showToast(isAdmin ? "Bienvenido al Modo Administrador." : "Sesión iniciada correctamente.");
            } catch (error) {
                showToast("Correo o contraseña incorrectos.");
            }
        });

        document.getElementById("logoutBtn").addEventListener("click", async () => {
            await auth.signOut();
            showToast("Sesión cerrada.");
        });

        function renderAccountView() {
            if (!currentUser) {
                authFormsContainer.classList.remove("hidden");
                userDashboard.classList.add("hidden");
                return;
            }

            const isAdmin = currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();
            authFormsContainer.classList.add("hidden");
            userDashboard.classList.remove("hidden");

            document.getElementById("welcomeUserTitle").textContent = `Hola, ${currentUser.displayName || (isAdmin ? "Dillan Aldás" : "Cliente")}`;
            document.getElementById("welcomeUserEmail").textContent = currentUser.email;
            document.getElementById("userRoleBadge").textContent = isAdmin ? "ADMINISTRADOR" : "CLIENTE VERIFICADO";

            const adminPanel = document.getElementById("adminPanelSection");
            if (isAdmin) {
                adminPanel.classList.remove("hidden");
                subscribeAdminInventory();
            } else {
                adminPanel.classList.add("hidden");
            }
        }

        // Publicar / Editar Producto en Firestore
        const productAdminForm = document.getElementById("productAdminForm");
        const prodImageFile = document.getElementById("prodImageFile");
        let uploadedImageBase64 = "";

        prodImageFile?.addEventListener("change", (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.size > 650000) {
                showToast("La imagen debe pesar menos de 650 KB o usa una URL externa.");
                prodImageFile.value = "";
                return;
            }
            const reader = new FileReader();
            reader.onload = () => { uploadedImageBase64 = reader.result; };
            reader.readAsDataURL(file);
        });

        productAdminForm?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const editId = document.getElementById("editProductId").value;
            const name = document.getElementById("prodName").value.trim();
            const price = parseFloat(document.getElementById("prodPrice").value);
            const stock = parseInt(document.getElementById("prodStock").value);
            const category = document.getElementById("prodCategory").value;
            const imageUrl = document.getElementById("prodImage").value.trim();
            const desc = document.getElementById("prodDesc").value.trim();

            const finalImage = uploadedImageBase64 || imageUrl || "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80";

            try {
                if (editId) {
                    await db.collection("productos").doc(editId).update({
                        name, price, stock, category, image: finalImage, desc
                    });
                    showToast("Producto actualizado en la nube.");
                } else {
                    await db.collection("productos").add({
                        name,
                        price,
                        stock,
                        category,
                        image: finalImage,
                        desc,
                        createdAt: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    showToast("Producto publicado en la tienda.");
                }
                resetAdminForm();
            } catch (error) {
                console.error("Error guardando producto:", error);
                showToast("Error al guardar en Firestore: " + error.message);
            }
        });

        function resetAdminForm() {
            productAdminForm.reset();
            document.getElementById("editProductId").value = "";
            document.getElementById("productFormTitle").textContent = "Publicar Nuevo Producto";
            document.getElementById("cancelEditBtn").classList.add("hidden");
            uploadedImageBase64 = "";
        }

        document.getElementById("cancelEditBtn")?.addEventListener("click", resetAdminForm);

        let adminUnsubscribe = null;
        function subscribeAdminInventory() {
            if (adminUnsubscribe) return;
            const list = document.getElementById("adminProductsList");
            const countEl = document.getElementById("adminProductCount");

            adminUnsubscribe = db.collection("productos").orderBy("createdAt", "desc").onSnapshot((snapshot) => {
                const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                countEl.textContent = items.length;

                if (items.length === 0) {
                    list.innerHTML = `
                        <p style="color: var(--text-muted); margin-bottom: 1rem;">Aún no tienes productos en Firestore.</p>
                        <button type="button" id="seedDefaultBtn" class="btn-nexxt" style="border:none; cursor:pointer;">Cargar 4 Productos Iniciales</button>
                    `;
                    document.getElementById("seedDefaultBtn")?.addEventListener("click", seedInitialProducts);
                    return;
                }

                list.innerHTML = items.map(p => `
                    <div class="admin-product-row">
                        <div>
                            <strong style="display:block;">${p.name}</strong>
                            <span style="font-size:0.82rem; color: var(--text-muted);">${p.category} • $${Number(p.price).toFixed(2)} • Stock: ${p.stock}</span>
                        </div>
                        <div class="admin-row-actions">
                            <button class="btn-sm btn-edit" data-id="${p.id}">Editar</button>
                            <button class="btn-sm btn-del" data-id="${p.id}">Borrar</button>
                        </div>
                    </div>
                `).join("");

                list.querySelectorAll(".btn-edit").forEach(btn => {
                    btn.addEventListener("click", () => {
                        const prod = items.find(p => p.id === btn.getAttribute("data-id"));
                        if (!prod) return;
                        document.getElementById("editProductId").value = prod.id;
                        document.getElementById("prodName").value = prod.name;
                        document.getElementById("prodPrice").value = prod.price;
                        document.getElementById("prodStock").value = prod.stock;
                        document.getElementById("prodCategory").value = prod.category;
                        document.getElementById("prodImage").value = (prod.image || "").startsWith("data:") ? "" : (prod.image || "");
                        document.getElementById("prodDesc").value = prod.desc;
                        document.getElementById("productFormTitle").textContent = "Editando Producto";
                        document.getElementById("cancelEditBtn").classList.remove("hidden");
                    });
                });

                list.querySelectorAll(".btn-del").forEach(btn => {
                    btn.addEventListener("click", async () => {
                        try {
                            await db.collection("productos").doc(btn.getAttribute("data-id")).delete();
                            showToast("Producto eliminado de Firestore.");
                        } catch (err) {
                            showToast("Error al eliminar: " + err.message);
                        }
                    });
                });
            });
        }

        async function seedInitialProducts() {
            const samples = [
                {
                    name: "SSD NVMe M.2 1TB PCIe 4.0",
                    price: 68.00,
                    stock: 6,
                    category: "Hardware",
                    image: "https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80",
                    desc: "Unidad de estado sólido de alta velocidad para actualización de laptops y PC. Incluye instalación opcional.",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                },
                {
                    name: "Interruptor Inteligente Wi-Fi Touch (2 Canales)",
                    price: 24.50,
                    stock: 10,
                    category: "Domótica",
                    image: "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=800&q=80",
                    desc: "Compatible con Alexa, Google Home y app móvil. Panel de vidrio templado con control remoto.",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                },
                {
                    name: "Licencia Windows 11 Pro + Office 2021 Pro Plus",
                    price: 29.00,
                    stock: 25,
                    category: "Software",
                    image: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=80",
                    desc: "Activación original permanente con soporte remoto incluido para instalación.",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                },
                {
                    name: "Memoria RAM DDR4 16GB 3200MHz Laptop",
                    price: 42.00,
                    stock: 8,
                    category: "Hardware",
                    image: "https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=800&q=80",
                    desc: "Módulo SODIMM de alto rendimiento para multitarea fluida y mejora de rendimiento.",
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                }
            ];

            for (const item of samples) {
                await db.collection("productos").add(item);
            }
            showToast("4 productos iniciales cargados en Firebase.");
        }
    }
    // =========================================
    // 7. GESTOR DE PROYECTOS Y NOTICIAS (CMS)
    // =========================================
    const publicProjectsGrid = document.getElementById("publicProjectsGrid");
    if (publicProjectsGrid) {
        db.collection("proyectos").orderBy("date", "desc").onSnapshot((snapshot) => {
            const projects = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            if (projects.length === 0) {
                publicProjectsGrid.innerHTML = `<p style="color: var(--text-muted); grid-column: 1/-1; text-align: center;">Pronto compartiremos nuestros proyectos y noticias aquí.</p>`;
                return;
            }
            publicProjectsGrid.innerHTML = projects.map(p => `
                <a href="entrada.html?id=${p.id}" class="project-card-link">
                    <article class="project-card">
                        <img src="${p.image || 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=900&q=80'}" alt="${p.title}" class="project-card-img">
                        <div class="project-card-body">
                            <div class="project-meta">
                                <span class="card-badge" style="margin:0;">${p.tag}</span>
                                <span class="project-date">${p.date || ''}</span>
                            </div>
                            <h3>${p.title}</h3>
                            <p>${(p.summary || '').slice(0, 140)}${(p.summary || '').length > 140 ? '...' : ''}</p>
                            <span class="link-arrow" style="margin-top: 1rem;">Leer publicación y comentar <span class="material-symbols-outlined">east</span></span>
                        </div>
                    </article>
                </a>
            `).join("");
        }, (err) => {
            console.error("Error cargando proyectos:", err);
            publicProjectsGrid.innerHTML = `<p style="color: #f87171; grid-column: 1/-1; text-align: center;">Error al cargar los proyectos.</p>`;
        });
    }

    // Pestañas del CMS en login.html
    const cmsTabProducts = document.getElementById("cmsTabProducts");
    const cmsTabProjects = document.getElementById("cmsTabProjects");
    const cmsProductsView = document.getElementById("cmsProductsView");
    const cmsProjectsView = document.getElementById("cmsProjectsView");

    if (cmsTabProducts && cmsTabProjects) {
        cmsTabProducts.addEventListener("click", () => {
            cmsTabProducts.classList.add("active");
            cmsTabProjects.classList.remove("active");
            cmsProductsView.classList.remove("hidden");
            cmsProjectsView.classList.add("hidden");
        });

        cmsTabProjects.addEventListener("click", () => {
            cmsTabProjects.classList.add("active");
            cmsTabProducts.classList.remove("active");
            cmsProjectsView.classList.remove("hidden");
            cmsProductsView.classList.add("hidden");
            subscribeAdminProjects();
        });
    }

    // Formulario de Proyectos/Noticias
    const projectAdminForm = document.getElementById("projectAdminForm");
    const projImageFile = document.getElementById("projImageFile");
    let projUploadedBase64 = "";

    projImageFile?.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (!file) return;
        if (file.size > 650000) {
            showToast("La imagen debe pesar menos de 650 KB o usa una URL externa.");
            projImageFile.value = "";
            return;
        }
        const reader = new FileReader();
        reader.onload = () => { projUploadedBase64 = reader.result; };
        reader.readAsDataURL(file);
    });

    projectAdminForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const editId = document.getElementById("editProjectId").value;
        const title = document.getElementById("projTitle").value.trim();
        const tag = document.getElementById("projTag").value;
        const date = document.getElementById("projDate").value;
        const imageUrl = document.getElementById("projImage").value.trim();
        const summary = document.getElementById("projSummary").value.trim();

        const finalImage = projUploadedBase64 || imageUrl || "https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=900&q=80";

        try {
            if (editId) {
                await db.collection("proyectos").doc(editId).update({
                    title, tag, date, image: finalImage, summary
                });
                showToast("Entrada actualizada.");
            } else {
                await db.collection("proyectos").add({
                    title, tag, date, image: finalImage, summary,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                showToast("Entrada publicada en Soluciones.");
            }
            resetProjectForm();
        } catch (error) {
            showToast("Error al guardar entrada: " + error.message);
        }
    });

    function resetProjectForm() {
        projectAdminForm?.reset();
        const idEl = document.getElementById("editProjectId");
        if (idEl) idEl.value = "";
        const titleEl = document.getElementById("projectFormTitle");
        if (titleEl) titleEl.textContent = "Publicar Entrada / Proyecto";
        document.getElementById("cancelProjectEditBtn")?.classList.add("hidden");
        projUploadedBase64 = "";
    }

    document.getElementById("cancelProjectEditBtn")?.addEventListener("click", resetProjectForm);

    let adminProjectsUnsubscribe = null;
    function subscribeAdminProjects() {
        if (adminProjectsUnsubscribe) return;
        const list = document.getElementById("adminProjectsList");
        const countEl = document.getElementById("adminProjectCount");
        if (!list) return;

        adminProjectsUnsubscribe = db.collection("proyectos").orderBy("date", "desc").onSnapshot((snapshot) => {
            const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            if (countEl) countEl.textContent = items.length;

            if (items.length === 0) {
                list.innerHTML = `<p style="color: var(--text-muted);">Aún no hay proyectos ni noticias publicadas.</p>`;
                return;
            }

            list.innerHTML = items.map(p => `
                <div class="admin-product-row">
                    <div>
                        <strong style="display:block;">${p.title}</strong>
                        <span style="font-size:0.82rem; color: var(--text-muted);">${p.tag} • ${p.date || ''}</span>
                    </div>
                    <div class="admin-row-actions">
                        <button class="btn-sm btn-edit btn-edit-proj" data-id="${p.id}">Editar</button>
                        <button class="btn-sm btn-del btn-del-proj" data-id="${p.id}">Borrar</button>
                    </div>
                </div>
            `).join("");

            list.querySelectorAll(".btn-edit-proj").forEach(btn => {
                btn.addEventListener("click", () => {
                    const proj = items.find(p => p.id === btn.getAttribute("data-id"));
                    if (!proj) return;
                    document.getElementById("editProjectId").value = proj.id;
                    document.getElementById("projTitle").value = proj.title;
                    document.getElementById("projTag").value = proj.tag;
                    document.getElementById("projDate").value = proj.date || "";
                    document.getElementById("projImage").value = (proj.image || "").startsWith("data:") ? "" : (proj.image || "");
                    document.getElementById("projSummary").value = proj.summary;
                    document.getElementById("projectFormTitle").textContent = "Editando Entrada";
                    document.getElementById("cancelProjectEditBtn").classList.remove("hidden");
                });
            });

            list.querySelectorAll(".btn-del-proj").forEach(btn => {
                btn.addEventListener("click", async () => {
                    try {
                        await db.collection("proyectos").doc(btn.getAttribute("data-id")).delete();
                        showToast("Entrada eliminada.");
                    } catch (err) {
                        showToast("Error al eliminar: " + err.message);
                    }
                });
            });
        });
    }
    // =========================================
    // 8. PÁGINA DE LECTURA Y COMENTARIOS (entrada.html)
    // =========================================
    const articleContent = document.getElementById("articleContent");
    if (articleContent) {
        const params = new URLSearchParams(window.location.search);
        const postId = params.get("id");

        if (!postId) {
            articleContent.innerHTML = `<p style="color:#f87171; padding:3rem; text-align:center;">No se especificó ninguna publicación.</p>`;
        } else {
            // Cargar datos del artículo
            db.collection("proyectos").doc(postId).get().then((doc) => {
                if (!doc.exists) {
                    articleContent.innerHTML = `<p style="color:#f87171; padding:3rem; text-align:center;">Esta publicación no existe o fue eliminada.</p>`;
                    return;
                }

                const p = doc.data();
                document.title = `${p.title} | D-Tech Media Solutions`;
                const shareUrl = encodeURIComponent(window.location.href);
                const shareText = encodeURIComponent(`Mira esta publicación de D-Tech Media Solutions: ${p.title}`);

                articleContent.innerHTML = `
                    <img src="${p.image || 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=1200&q=85'}" alt="${p.title}" class="article-hero-img">
                    <div class="article-body">
                        <div class="project-meta">
                            <span class="card-badge" style="margin:0;">${p.tag}</span>
                            <span class="project-date">${p.date || ''}</span>
                        </div>
                        <h1>${p.title}</h1>
                        <div class="article-text">${p.summary}</div>
                        <div class="article-share-bar">
                            <span style="color: var(--text-muted); font-size: 0.9rem;">¿Te resultó útil esta publicación?</span>
                            <a href="https://wa.me/?text=${shareText}%20${shareUrl}" target="_blank" class="btn-action btn-wp" style="padding: 0.6rem 1.2rem; font-size: 0.88rem;">
                                Compartir por WhatsApp
                            </a>
                        </div>
                    </div>
                `;
            });

            // Mostrar formulario o invitación a iniciar sesión según estado
            auth.onAuthStateChanged((user) => {
                const container = document.getElementById("commentFormContainer");
                if (!container) return;

                if (!user) {
                    container.innerHTML = `
                        <div class="comment-login-prompt">
                            <p>Inicia sesión con tu cuenta de cliente para dejar un comentario.</p>
                            <a href="login.html" class="btn-nexxt" style="padding: 0.65rem 1.5rem; font-size: 0.9rem;">Iniciar Sesión</a>
                        </div>
                    `;
                } else {
                    container.innerHTML = `
                        <form id="newCommentForm" class="comment-form">
                            <textarea id="commentInput" rows="3" required placeholder="Escribe tu comentario o pregunta sobre esta publicación..."></textarea>
                            <button type="submit" class="btn-nexxt" style="border:none; cursor:pointer; padding: 0.7rem 1.6rem;">Publicar Comentario</button>
                        </form>
                    `;

                    document.getElementById("newCommentForm").addEventListener("submit", async (e) => {
                        e.preventDefault();
                        const text = document.getElementById("commentInput").value.trim();
                        if (!text) return;

                        try {
                            await db.collection("proyectos").doc(postId).collection("comentarios").add({
                                author: user.displayName || user.email.split("@")[0],
                                authorEmail: user.email,
                                text: text,
                                createdAt: firebase.firestore.FieldValue.serverTimestamp()
                            });
                            document.getElementById("commentInput").value = "";
                            showToast("Comentario publicado.");
                        } catch (err) {
                            showToast("Error al comentar: " + err.message);
                        }
                    });
                }
            });

            // Escuchar comentarios en tiempo real
            const commentsList = document.getElementById("commentsList");
            const commentsCount = document.getElementById("commentsCount");

            db.collection("proyectos").doc(postId).collection("comentarios")
                .orderBy("createdAt", "desc")
                .onSnapshot((snapshot) => {
                    const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                    if (commentsCount) commentsCount.textContent = items.length;

                    if (items.length === 0) {
                        commentsList.innerHTML = `<p style="color: var(--text-muted);">Aún no hay comentarios. ¡Sé el primero en opinar!</p>`;
                        return;
                    }

                    const isAdmin = currentUser && currentUser.email.toLowerCase() === ADMIN_EMAIL.toLowerCase();

                    commentsList.innerHTML = items.map(c => {
                        const dateStr = c.createdAt ? c.createdAt.toDate().toLocaleDateString("es-EC") : "Ahora";
                        return `
                            <div class="comment-item">
                                <div class="comment-header">
                                    <div>
                                        <span class="comment-author">${c.author}</span>
                                        <span class="comment-date"> • ${dateStr}</span>
                                    </div>
                                    ${isAdmin ? `<button class="btn-sm btn-del btn-del-comment" data-cid="${c.id}">Eliminar</button>` : ""}
                                </div>
                                <div class="comment-text">${c.text}</div>
                            </div>
                        `;
                    }).join("");

                    if (isAdmin) {
                        commentsList.querySelectorAll(".btn-del-comment").forEach(btn => {
                            btn.addEventListener("click", async () => {
                                await db.collection("proyectos").doc(postId).collection("comentarios").doc(btn.getAttribute("data-cid")).delete();
                                showToast("Comentario eliminado.");
                            });
                        });
                    }
                });
        }
    }
    // =========================================
    // 9. FICHA DE DETALLE DE PRODUCTO (producto.html)
    // =========================================
    const productDetailContent = document.getElementById("productDetailContent");
    if (productDetailContent) {
        const params = new URLSearchParams(window.location.search);
        const prodId = params.get("id");

        if (!prodId) {
            productDetailContent.innerHTML = `<p style="color:#f87171; padding:3rem; text-align:center;">No se especificó ningún producto.</p>`;
        } else {
            db.collection("productos").doc(prodId).get().then((doc) => {
                if (!doc.exists) {
                    productDetailContent.innerHTML = `<p style="color:#f87171; padding:3rem; text-align:center;">Este producto no existe o fue retirado.</p>`;
                    return;
                }
                const p = { id: doc.id, ...doc.data() };
                document.title = `${p.name} | D-Tech Media Solutions`;
                const wpMsg = encodeURIComponent(`Hola D-Tech, me interesa obtener más información sobre el producto: ${p.name} ($${Number(p.price).toFixed(2)}).`);

                productDetailContent.innerHTML = `
                    <img src="${p.image || 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1000&q=80'}" alt="${p.name}" class="product-detail-img">
                    <div class="product-detail-info">
                        <div class="product-meta">
                            <span class="card-badge" style="margin:0;">${p.category}</span>
                            <span class="product-stock ${p.stock <= 0 ? 'out' : ''}">${p.stock > 0 ? `Stock disponible: ${p.stock}` : 'Agotado'}</span>
                        </div>
                        <h1>${p.name}</h1>
                        <div class="product-detail-price">$${Number(p.price).toFixed(2)}</div>
                        <div class="product-detail-desc">${p.desc}</div>
                        <div style="display:flex; gap:1rem; flex-wrap:wrap; align-items:center;">
                            <input type="number" id="detailQty" value="1" min="1" max="${Math.max(1, p.stock)}" style="width:72px; padding:0.75rem; border-radius:10px; border:1px solid #334155; background:var(--bg-dark); color:#fff; font-weight:700;">
                            <button id="detailAddCartBtn" class="btn-nexxt" style="border:none; cursor:pointer;" ${p.stock <= 0 ? 'disabled style="opacity:0.4;"' : ''}>
                                <span class="material-symbols-outlined">add_shopping_cart</span> Agregar al carrito
                            </button>
                            <a href="https://wa.me/${WHATSAPP_NUMBER}?text=${wpMsg}" target="_blank" class="btn-action btn-wp" style="padding:0.85rem 1.4rem;">Preguntar por WhatsApp</a>
                        </div>
                    </div>
                `;

                document.getElementById("detailAddCartBtn")?.addEventListener("click", () => {
                    if (!currentUser) {
                        showToast("Inicia sesión para agregar al carrito. Redirigiendo...");
                        setTimeout(() => { window.location.href = "login.html"; }, 1200);
                        return;
                    }
                    const qty = Math.max(1, parseInt(document.getElementById("detailQty").value) || 1);
                    if (qty > p.stock) {
                        showToast("No hay suficiente stock.");
                        return;
                    }
                    const cart = getCart();
                    const existing = cart.find(i => i.id === p.id);
                    if (existing) existing.qty = Math.min(p.stock, existing.qty + qty);
                    else cart.push({ id: p.id, name: p.name, price: Number(p.price), qty });
                    saveCart(cart);
                    showToast(`Agregado (${qty}x) al carrito.`);
                });
            });
        }
    }

    // =========================================
    // 10. SEGUIMIENTO DE REPARACIONES (servicios.html)
    // =========================================
    const repairSearchForm = document.getElementById("repairSearchForm");
    if (repairSearchForm) {
        repairSearchForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const code = document.getElementById("repairCodeInput").value.trim().toUpperCase();
            const resultBox = document.getElementById("repairResultBox");
            if (!code) return;

            resultBox.classList.remove("hidden");
            resultBox.innerHTML = `<p style="color:var(--text-muted);">Buscando orden ${code}...</p>`;

            try {
                const doc = await db.collection("reparaciones").doc(code).get();
                if (!doc.exists) {
                    resultBox.innerHTML = `<p style="color:#f87171;">No encontramos ninguna orden con el código <strong>${code}</strong>. Verifica el código o escríbenos por WhatsApp.</p>`;
                    return;
                }
                const r = doc.data();
                resultBox.innerHTML = `
                    <div class="project-meta">
                        <span class="card-badge" style="margin:0;">${r.status}</span>
                        <span class="project-date">Orden: ${code}</span>
                    </div>
                    <h4 style="margin:0.5rem 0;">${r.device}</h4>
                    <p style="color:var(--text-muted); font-size:0.92rem; margin-bottom:0.6rem;"><strong>Cliente:</strong> ${r.client} ${r.budget ? ` • <strong>Presupuesto:</strong> $${Number(r.budget).toFixed(2)}` : ''}</p>
                    <p style="color:#e2e8f0; font-size:0.95rem;">${r.notes || 'Sin observaciones adicionales.'}</p>
                `;
            } catch (err) {
                resultBox.innerHTML = `<p style="color:#f87171;">Error al consultar: ${err.message}</p>`;
            }
        });
    }

    // Filtros y búsqueda para el Noticiero en servicios.html
    const projFilters = document.getElementById("projectCategoryFilters");
    const projSearch = document.getElementById("projectSearchInput");
    if (projFilters && projSearch && publicProjectsGrid) {
        let activeTag = "Todos";
        let activeQuery = "";
        let cachedProjects = [];

        db.collection("proyectos").orderBy("date", "desc").onSnapshot((snap) => {
            cachedProjects = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            renderFilteredProjects();
        });

        function renderFilteredProjects() {
            const list = cachedProjects.filter(p => {
                const okTag = activeTag === "Todos" || p.tag === activeTag;
                const okText = (p.title || "").toLowerCase().includes(activeQuery) || (p.summary || "").toLowerCase().includes(activeQuery);
                return okTag && okText;
            });
            if (list.length === 0) {
                publicProjectsGrid.innerHTML = `<p style="color: var(--text-muted); grid-column:1/-1; text-align:center;">No hay publicaciones que coincidan con tu filtro.</p>`;
                return;
            }
            publicProjectsGrid.innerHTML = list.map(p => `
                <a href="entrada.html?id=${p.id}" class="project-card-link">
                    <article class="project-card">
                        <img src="${p.image || 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=900&q=80'}" alt="${p.title}" class="project-card-img">
                        <div class="project-card-body">
                            <div class="project-meta">
                                <span class="card-badge" style="margin:0;">${p.tag}</span>
                                <span class="project-date">${p.date || ''} • ${p.views || 0} vistas</span>
                            </div>
                            <h3>${p.title}</h3>
                            <p>${(p.summary || '').slice(0, 140)}${(p.summary || '').length > 140 ? '...' : ''}</p>
                            <span class="link-arrow" style="margin-top: 1rem;">Leer publicación <span class="material-symbols-outlined">east</span></span>
                        </div>
                    </article>
                </a>
            `).join("");
        }

        projFilters.querySelectorAll(".filter-btn").forEach(btn => {
            btn.addEventListener("click", () => {
                projFilters.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
                btn.classList.add("active");
                activeTag = btn.getAttribute("data-tag");
                renderFilteredProjects();
            });
        });

        projSearch.addEventListener("input", (e) => {
            activeQuery = e.target.value.toLowerCase().trim();
            renderFilteredProjects();
        });
    }

    // =========================================
    // 11. VISTAS, ME GUSTA Y RELACIONADOS (entrada.html)
    // =========================================
    const relatedPostsGrid = document.getElementById("relatedPostsGrid");
    if (articleContent && relatedPostsGrid) {
        const params = new URLSearchParams(window.location.search);
        const currentPostId = params.get("id");

        if (currentPostId) {
            // Sumar 1 vista automáticamente
            db.collection("proyectos").doc(currentPostId).update({
                views: firebase.firestore.FieldValue.increment(1)
            }).catch(() => {});

            // Inyectar barra de likes y vistas cuando cargue el artículo
            const statsObserver = new MutationObserver(() => {
                const shareBar = articleContent.querySelector(".article-share-bar");
                if (shareBar && !articleContent.querySelector(".article-stats-bar")) {
                    db.collection("proyectos").doc(currentPostId).onSnapshot((doc) => {
                        if (!doc.exists) return;
                        const d = doc.data();
                        let stats = articleContent.querySelector(".article-stats-bar");
                        if (!stats) {
                            stats = document.createElement("div");
                            stats.className = "article-stats-bar";
                            shareBar.parentNode.insertBefore(stats, shareBar);
                        }
                        const likedKey = `dtech_liked_${currentPostId}`;
                        const isLiked = localStorage.getItem(likedKey) === "1";
                        stats.innerHTML = `
                            <span>👁️ ${d.views || 0} vistas</span>
                            <button type="button" class="btn-like ${isLiked ? 'liked' : ''}" id="likePostBtn">
                                <span class="material-symbols-outlined" style="font-size:18px;">thumb_up</span>
                                Útil (${d.likes || 0})
                            </button>
                        `;
                        stats.querySelector("#likePostBtn").addEventListener("click", async () => {
                            if (localStorage.getItem(likedKey) === "1") return;
                            localStorage.setItem(likedKey, "1");
                            await db.collection("proyectos").doc(currentPostId).update({
                                likes: firebase.firestore.FieldValue.increment(1)
                            });
                            showToast("¡Gracias por tu valoración!");
                        });
                    });
                }
            });
            statsObserver.observe(articleContent, { childList: true, subtree: true });

            // Cargar publicaciones relacionadas
            db.collection("proyectos").orderBy("date", "desc").limit(4).get().then((snap) => {
                const others = snap.docs
                    .map(d => ({ id: d.id, ...d.data() }))
                    .filter(p => p.id !== currentPostId)
                    .slice(0, 3);
                if (others.length === 0) {
                    document.getElementById("relatedPostsSection").classList.add("hidden");
                    return;
                }
                relatedPostsGrid.innerHTML = others.map(p => `
                    <a href="entrada.html?id=${p.id}" class="project-card-link">
                        <article class="project-card">
                            <img src="${p.image || 'https://images.unsplash.com/photo-1558002038-1055907df827?auto=format&fit=crop&w=600&q=80'}" alt="${p.title}" class="project-card-img" style="height:140px;">
                            <div class="project-card-body" style="padding:1rem;">
                                <span class="card-badge" style="margin-bottom:0.4rem;">${p.tag}</span>
                                <h3 style="font-size:1rem;">${p.title}</h3>
                            </div>
                        </article>
                    </a>
                `).join("");
            });
        }
    }

    // =========================================
    // 12. PESTAÑAS DE PEDIDOS Y REPARACIONES EN ADMIN (login.html)
    // =========================================
    const cmsTabOrders = document.getElementById("cmsTabOrders");
    const cmsTabRepairs = document.getElementById("cmsTabRepairs");
    const cmsOrdersView = document.getElementById("cmsOrdersView");
    const cmsRepairsView = document.getElementById("cmsRepairsView");

    if (cmsTabOrders && cmsTabRepairs) {
        function hideAllCmsViews() {
            [cmsTabProducts, cmsTabProjects, cmsTabOrders, cmsTabRepairs].forEach(b => b?.classList.remove("active"));
            [cmsProductsView, cmsProjectsView, cmsOrdersView, cmsRepairsView].forEach(v => v?.classList.add("hidden"));
        }

        cmsTabProducts?.addEventListener("click", () => { hideAllCmsViews(); cmsTabProducts.classList.add("active"); cmsProductsView.classList.remove("hidden"); });
        cmsTabProjects?.addEventListener("click", () => { hideAllCmsViews(); cmsTabProjects.classList.add("active"); cmsProjectsView.classList.remove("hidden"); });

        let ordersLoaded = false;
        cmsTabOrders.addEventListener("click", () => {
            hideAllCmsViews();
            cmsTabOrders.classList.add("active");
            cmsOrdersView.classList.remove("hidden");
            if (!ordersLoaded) {
                ordersLoaded = true;
                db.collection("pedidos").orderBy("fecha", "desc").onSnapshot((snap) => {
                    const list = document.getElementById("adminOrdersList");
                    document.getElementById("adminOrdersCount").textContent = snap.size;
                    if (snap.empty) {
                        list.innerHTML = `<p style="color:var(--text-muted);">Aún no hay pedidos registrados.</p>`;
                        return;
                    }
                    list.innerHTML = snap.docs.map(doc => {
                        const o = doc.data();
                        const itemsText = (o.items || []).map(i => `${i.qty}x ${i.name}`).join(", ");
                        const fechaStr = o.fecha ? o.fecha.toDate().toLocaleString("es-EC") : "Reciente";
                        return `
                            <div class="admin-product-row" style="flex-wrap:wrap;">
                                <div>
                                    <strong>${o.clienteNombre || o.clienteEmail}</strong> — <span style="color:var(--accent-bright);">$${Number(o.total || 0).toFixed(2)}</span>
                                    <span style="display:block; font-size:0.82rem; color:var(--text-muted);">${itemsText} • ${fechaStr}</span>
                                </div>
                                <select class="order-status-select" data-oid="${doc.id}">
                                    ${["Pendiente", "En proceso", "Entregado", "Cancelado"].map(st => `<option value="${st}" ${o.estado === st ? 'selected' : ''}>${st}</option>`).join("")}
                                </select>
                            </div>
                        `;
                    }).join("");

                    list.querySelectorAll(".order-status-select").forEach(sel => {
                        sel.addEventListener("change", async () => {
                            await db.collection("pedidos").doc(sel.getAttribute("data-oid")).update({ estado: sel.value });
                            showToast("Estado del pedido actualizado.");
                        });
                    });
                });
            }
        });

        let repairsLoaded = false;
        cmsTabRepairs.addEventListener("click", () => {
            hideAllCmsViews();
            cmsTabRepairs.classList.add("active");
            cmsRepairsView.classList.remove("hidden");
            if (!repairsLoaded) {
                repairsLoaded = true;
                db.collection("reparaciones").orderBy("updatedAt", "desc").onSnapshot((snap) => {
                    const list = document.getElementById("adminRepairsList");
                    document.getElementById("adminRepairsCount").textContent = snap.size;
                    if (snap.empty) {
                        list.innerHTML = `<p style="color:var(--text-muted);">No hay órdenes de reparación registradas.</p>`;
                        return;
                    }
                    list.innerHTML = snap.docs.map(doc => {
                        const r = doc.data();
                        return `
                            <div class="admin-product-row">
                                <div>
                                    <strong>${doc.id} — ${r.device}</strong>
                                    <span style="display:block; font-size:0.82rem; color:var(--text-muted);">${r.client} • ${r.status} ${r.budget ? `• $${Number(r.budget).toFixed(2)}` : ''}</span>
                                </div>
                                <div class="admin-row-actions">
                                    <button class="btn-sm btn-del btn-del-rep" data-code="${doc.id}">Borrar</button>
                                </div>
                            </div>
                        `;
                    }).join("");

                    list.querySelectorAll(".btn-del-rep").forEach(btn => {
                        btn.addEventListener("click", async () => {
                            await db.collection("reparaciones").doc(btn.getAttribute("data-code")).delete();
                            showToast("Orden eliminada.");
                        });
                    });
                });
            }
        });

        document.getElementById("repairAdminForm")?.addEventListener("submit", async (e) => {
            e.preventDefault();
            const code = document.getElementById("repCode").value.trim().toUpperCase();
            const status = document.getElementById("repStatus").value;
            const client = document.getElementById("repClient").value.trim();
            const device = document.getElementById("repDevice").value.trim();
            const budget = parseFloat(document.getElementById("repBudget").value) || 0;
            const notes = document.getElementById("repNotes").value.trim();

            await db.collection("reparaciones").doc(code).set({
                client, device, status, budget, notes,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            e.target.reset();
            showToast(`Orden ${code} guardada.`);
        });
    }
});
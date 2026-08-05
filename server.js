const express = require("express");
const mysql = require("mysql2");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const bcrypt = require("bcryptjs");

const app = express();

/* =========================
   MIDDLEWARES
========================= */
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

/* =========================
   📁 GARANTIR PASTA UPLOADS
========================= */
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir);
}

/* =========================
   📁 SERVIR IMAGENS
========================= */
app.use("/uploads", express.static(uploadDir));

/* =========================
   🔌 MYSQL (POOL)
========================= */
const db = mysql.createPool({
    host: "localhost",
    user: "root",
    password: "JoséHamuyela$37",
    database: "Lobito_Online",
});

/* =========================
   📦 MULTER
========================= */
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const nome = Date.now() + path.extname(file.originalname);
        cb(null, nome);
    }
});

const upload = multer({ storage });

/* =========================
   👤 REGISTER
========================= */
app.post("/register", upload.single("foto"), async (req, res) => {


    try {
        console.log("BODY:", req.body);   // 👈 AQUI
        console.log("FILE:", req.file);   // 👈 AQUI

        const { nome, email, senha, telefone } = req.body;
        const foto = req.file ? req.file.filename : null;

        // validação
        if (!nome || !email || !senha || !telefone) {
            return res.status(400).json({ message: "Preencha todos os campos" });
        }

        // verificar email
        db.query("SELECT * FROM usuario WHERE email = ?", [email], async (err, result) => {
            if (err) {
                console.log("Erro SELECT:", err);
                return res.status(500).json({ message: "Erro no servidor" });
            }

            if (result.length > 0) {
                return res.status(400).json({ message: "Email já existe" });
            }

            // 🔐 hash senha
            const hashedPassword = await bcrypt.hash(senha, 10);

            const sql = `
        INSERT INTO usuario (nome, email, senha, telefone, foto)
        VALUES (?, ?, ?, ?, ?)
      `;

            db.query(sql, [nome, email, hashedPassword, telefone, foto], (err) => {
                if (err) {
                    console.log("Erro INSERT:", err);
                    return res.status(500).json({ message: "Erro ao criar usuário" });
                }

                res.json({ success: true, message: "Usuário criado com sucesso!" });
            });
        });

    } catch (error) {
        console.log("Erro geral:", error);
        res.status(500).json({ message: "Erro interno" });
    }
});
/*==============================================
   📃 INFORMAÇÃO DO PRODUTO 
================================================*/


/* =========================
   📊 RELATÓRIOS
========================= */
app.get("/relatorios", (req, res) => {

    const dados = {};

    // total usuários
    db.query("SELECT COUNT(*) AS total FROM usuario", (err, result) => {
        if (err) return res.status(500).json({ message: "Erro" });

        dados.total_usuarios = result[0].total;

        // total produtos
        db.query("SELECT COUNT(*) AS total FROM produto", (err, result) => {
            if (err) return res.status(500).json({ message: "Erro" });

            dados.total_produtos = result[0].total;

            // total vendas (simulado)
            db.query("SELECT SUM(preco) AS total FROM produto", (err, result) => {
                if (err) return res.status(500).json({ message: "Erro" });

                dados.total_vendas = result[0].total || 0;

                // produtos mais vendidos (simulação)
                db.query(`
                    SELECT nome, preco as total_vendido 
                    FROM produto 
                    LIMIT 5
                `, (err, result) => {
                    if (err) return res.status(500).json({ message: "Erro" });

                    dados.produtos = result;

                    res.json(dados);
                });
            });
        });
    });
});






/* =========================
   🔐 LOGIN
========================= */
app.post("/login", (req, res) => {
    const { email, senha } = req.body;

    if (!email || !senha) {
        return res.status(400).json({ success: false, message: "Campos vazios" });
    }

    db.query("SELECT * FROM usuario WHERE email = ?", [email], async (err, result) => {
        if (err) return res.status(500).json({ message: "Erro no servidor" });

        if (result.length === 0) {
            return res.json({ success: false });
        }

        const user = result[0];

        // 🔐 COMPARAR SENHA
        const match = await bcrypt.compare(senha, user.senha);

        if (!match) {
            return res.json({ success: false });
        }

        res.json({
            success: true,
            user: {
                id: user.id,
                nome: user.nome,
                email: user.email,
                foto: user.foto
                    ? `http://localhost:3000/uploads/${user.foto}`
                    : null
            }
        });
    });
});

/* =========================
   👤 GET USUÁRIOS
========================= */
app.get("/usuarios", (req, res) => {
    db.query("SELECT id, nome, email, foto FROM usuario", (err, results) => {
        if (err) return res.status(500).json({ message: "Erro no servidor" });

        const users = results.map(u => ({
            ...u,
            foto_url: u.foto
                ? `http://localhost:3000/uploads/${u.foto}`
                : null
        }));

        res.json(users);
    });
});

/* =========================
   📦 PRODUTOS
========================= */
app.get("/produtos", (req, res) => {
    db.query("SELECT * FROM produto", (err, results) => {
        if (err) return res.status(500).json({ message: "Erro no servidor" });

        const produtos = results.map(p => ({
            ...p,
            imagem_url: p.imagem
                ? `http://localhost:3000/uploads/${p.imagem}`
                : null
        }));

        res.json(produtos);
    });
});
app.get("/produto/:id", (req, res) => {
    const { id } = req.params;

    db.query(
        "SELECT * FROM produto WHERE id_produto = ?",
        [id],
        (err, results) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ erro: "Erro no servidor" });
            }

            if (results.length === 0) {
                return res.status(404).json({ erro: "Produto não encontrado" });
            }

            const produto = results[0];

            // adicionar URL da imagem
            produto.imagem_url = produto.imagem
                ? `http://localhost:3000/uploads/${produto.imagem}`
                : null;

            res.json(produto);
        }
    );
});
/* =========================
   ✏️ EDITAR PRODUTO
========================= */
app.put("/produtos/:id", upload.single("imagem"), (req, res) => {
    const { id } = req.params;
    const { nome, preco, descricao } = req.body;
    const imagem = req.file ? req.file.filename : null;

    // Primeiro buscar produto atual
    db.query("SELECT * FROM produto WHERE id_produto = ?", [id], (err, results) => {
        if (err) return res.status(500).json({ message: "Erro no servidor" });

        if (results.length === 0) {
            return res.status(404).json({ message: "Produto não encontrado" });
        }

        const produtoAtual = results[0];

        // Se nova imagem, apagar antiga
        if (imagem && produtoAtual.imagem) {
            const caminho = path.join(uploadDir, produtoAtual.imagem);
            if (fs.existsSync(caminho)) fs.unlinkSync(caminho);
        }

        const sql = `
            UPDATE produto
            SET nome = ?, preco = ?, descricao = ?, imagem = ?
            WHERE id_produto = ?
        `;

        db.query(sql, [
            nome,
            preco,
            descricao,
            imagem || produtoAtual.imagem,
            id
        ], (err) => {
            if (err) return res.status(500).json({ message: "Erro ao atualizar" });

            res.json({ message: "Produto atualizado com sucesso!" });
        });
    });
});


/* =========================
   ➕ CRIAR PRODUTO
========================= */
app.post("/produtos", upload.single("imagem"), (req, res) => {
    const { nome, preco, descricao, estoque } = req.body;
    const imagem = req.file ? req.file.filename : null;

    if (!nome || !preco || !estoque) {
        return res.status(400).json({ message: "Dados incompletos" });
    }

    const sql = `
        INSERT INTO produto (nome, preco, descricao, estoque, imagem)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(sql, [nome, preco, descricao, estoque, imagem], (err) => {
        if (err) return res.status(500).json({ message: "Erro ao criar produto" });

        res.json({ message: "Produto criado com sucesso!" });
    });
});




/* =========================
   ➕ CRIAR empresa
========================= */
app.post("/produtos", upload.single("imagem"), (req, res) => {
    const { nome, preco, descricao, estoque } = req.body;
    const imagem = req.file ? req.file.filename : null;

    if (!nome || !preco || !estoque) {
        return res.status(400).json({ message: "Dados incompletos" });
    }

    const sql = `
        INSERT INTO produto (nome, preco, descricao, estoque, imagem)
        VALUES (?, ?, ?, ?, ?)
    `;

    db.query(sql, [nome, preco, descricao, estoque, imagem], (err) => {
        if (err) return res.status(500).json({ message: "Erro ao criar produto" });

        res.json({ message: "Produto criado com sucesso!" });
    });
});




/* =========================
   🚀 START SERVER
========================= */
app.listen(3000, () => {
    console.log("🚀 Servidor rodando em http://localhost:3000");
});
import unittest
from decimal import Decimal
import psycopg
from app import create_app
from database import get_db_cursor
from services.usuario import criar_usuario
from services.produtos import criar_produto, atualizar_produto, alterar_status_produto
from services.periodos import iniciar_periodo, encerrar_periodo
from services.vendas import (
    abrir_ou_obter_dia,
    lancar_ou_somar_item,
    fechar_dia,
    reabrir_dia_administrativo,
)
from services.relatorios import obter_dashboard_diario

class TestRegrasCalculadoraLucro(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = create_app()
        cls.app.config["TESTING"] = True
        cls.client = cls.app.test_client()

        # Cria usuários dedicados ao teste
        cls.admin = criar_usuario(
            nome="Admin Teste Automatizado",
            email="admin.teste@calc.local",
            senha="SenhaForte123",
            perfil="administrador",
            origem="teste",
        )
        cls.operador = criar_usuario(
            nome="Operador Teste Automatizado",
            email="operador.teste@calc.local",
            senha="SenhaForte123",
            perfil="operador",
            criado_por_id=cls.admin["id"],
            origem="teste",
        )

    def test_01_permissoes_operador_bloqueadas(self):
        # Faz login como operador
        resp_login = self.client.post(
            "/api/auth/login",
            json={"email": "operador.teste@calc.local", "senha": "SenhaForte123"},
        )
        self.assertEqual(resp_login.status_code, 200)

        # Operador tenta cadastrar produto -> deve receber 403 Forbidden
        resp_prod = self.client.post(
            "/api/produtos",
            json={"nome": "Produto Proibido", "custo_producao": "5.00", "preco_venda": "10.00"},
        )
        self.assertEqual(resp_prod.status_code, 403)

        # Operador tenta iniciar período -> deve receber 403 Forbidden
        resp_per = self.client.post("/api/periodos", json={"data_inicio": "2026-12-01"})
        self.assertEqual(resp_per.status_code, 403)
    def test_02_fluxo_completo_historico_e_travas(self):
        # Garante que não há período aberto antes de iniciar o ciclo do teste
        with get_db_cursor() as cur:
            cur.execute("SELECT id FROM periodos WHERE status = 'aberto'")
            if cur.fetchone():
                self.skipTest("Já existe um período aberto em uso no banco local; pule ou encerre antes de rodar o fluxo de ciclo.")

        # 1. Cadastra produto com custo 10,00 e preço 25,00 (lucro unitário = 15,00)
        prod = criar_produto("Burger Teste", "10.00", "25.00", self.admin["id"])

        # 2. Inicia período e abre um dia
        periodo = iniciar_periodo("2026-12-10", self.admin["id"])
        venda_id, criado = abrir_ou_obter_dia("2026-12-10", self.operador["id"])
        self.assertTrue(criado)

        # 3. Lança 2 unidades (receita = 50,00, custo = 20,00, lucro = 30,00)
        lancar_ou_somar_item(venda_id, prod["id"], 2, self.operador["id"])

        # 4. Altera o cadastro do produto para custo 15,00 e preço 40,00
        atualizar_produto(prod["id"], "Burger Teste Premium", "15.00", "40.00", self.admin["id"])

        # 5. Verifica que o relatório do dia manteve os valores históricos (receita 50,00 e lucro 30,00)
        dash = obter_dashboard_diario(venda_id)
        self.assertEqual(dash["resumo"]["receita_total"], "50.00")
        self.assertEqual(dash["resumo"]["custo_total"], "20.00")
        self.assertEqual(dash["resumo"]["lucro_bruto"], "30.00")

        # 6. Fecha o dia e confirma que novos lançamentos são bloqueados
        fechar_dia(venda_id, self.operador["id"])
        with self.assertRaises(ValueError):
            lancar_ou_somar_item(venda_id, prod["id"], 1, self.operador["id"])

        # 7. Tenta reabrir com senha errada -> deve falhar
        with self.assertRaises(ValueError):
            reabrir_dia_administrativo(venda_id, self.admin["id"], "SenhaErrada")

        # 8. Reabre com senha correta do admin -> deve bloquear encerramento do período enquanto reaberto
        reabrir_dia_administrativo(venda_id, self.admin["id"], "SenhaForte123")
        with self.assertRaises(ValueError):
            encerrar_periodo(periodo["id"], "2026-12-15", self.admin["id"])

        # 9. Fecha o dia novamente e encerra o período definitivamente
        fechar_dia(venda_id, self.admin["id"])
        encerrar_periodo(periodo["id"], "2026-12-15", self.admin["id"])

        # 10. Tenta reabrir dia em período encerrado -> deve bloquear
        with self.assertRaises(ValueError):
            reabrir_dia_administrativo(venda_id, self.admin["id"], "SenhaForte123")

        # Desativa produto de teste
        alterar_status_produto(prod["id"], False, self.admin["id"])

    def test_03_auditoria_append_only(self):
        with get_db_cursor() as cur:
            cur.execute("SELECT id FROM auditoria LIMIT 1")
            reg = cur.fetchone()
            self.assertIsNotNone(reg)

            with self.assertRaises(psycopg.Error):
                cur.execute("DELETE FROM auditoria WHERE id = %s", (reg["id"],))

            with self.assertRaises(psycopg.Error):
                cur.execute("UPDATE auditoria SET descricao = 'Adulterado' WHERE id = %s", (reg["id"],))

if __name__ == "__main__":
    unittest.main(verbosity=2)

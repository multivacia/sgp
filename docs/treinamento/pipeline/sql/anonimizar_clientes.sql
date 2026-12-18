-- Anonimização complementar do dump SGP+ (clientes, placas, IPs).
-- Determinística: o mesmo cliente/placa real recebe sempre o mesmo valor fictício
-- dentro da execução, preservando o agrupamento (mesmo cliente com várias OS).
-- Não altera colaboradores nem usuários (decisão separada).

BEGIN;

-- 1. Clientes: mapa nome real -> nome fictício (lista fixa, repetida com sufixo se faltar)
CREATE TEMP TABLE _nomes(i int, nome text);
INSERT INTO _nomes(i, nome) SELECT row_number() OVER (), n FROM unnest(ARRAY[
 'André Moura','Beatriz Campos','Carlos Teixeira','Daniela Rocha','Eduardo Prado','Fernanda Lopes',
 'Gustavo Reis','Helena Duarte','Igor Nogueira','Juliana Pires','Lucas Barros','Mariana Couto',
 'Nelson Farias','Otávio Mendes','Paula Ribeiro','Renato Siqueira','Sabrina Torres','Thiago Amaral',
 'Vanessa Lima','William Castro','Alberto Neves','Bruna Martins','César Antunes','Débora Frota',
 'Elias Monteiro','Flávia Rezende','Gilberto Sales','Heloísa Paiva','Ivan Correia','Joana Brito',
 'Kleber Assis','Larissa Moraes','Márcio Valente','Natália Queiroz','Orlando Bastos','Priscila Leme',
 'Raul Fontes','Simone Arruda','Tadeu Pacheco','Úrsula Dias','Vitor Calado','Wagner Lacerda',
 'Adriano Serra','Bianca Freire','Cristiano Lobo','Denise Aguiar','Everton Melo','Fabiana Cunha',
 'Geraldo Matos','Hugo Peixoto','Isabela Rangel','Jorge Vidal','Karina Bueno','Leonardo Viana',
 'Mônica Prates','Nicolas Furtado','Olívia Sampaio','Pedro Godoy','Rafaela Dantas','Sérgio Lins',
 'Tânia Moura','Vinícius Saraiva','Yara Coelho','Zeca Andrade','Alice Barreto','Bruno Cavalcante'
]) AS n;

CREATE TEMP TABLE _map_cliente AS
SELECT c.client_name AS real_name,
       CASE
         WHEN c.client_name ~* '^BRV' THEN c.client_name                 -- uso interno, mantém
         WHEN c.client_name ~* '(LTDA|S/A|S\.A\.|EIRELI|ME$)' THEN 'Empresa Cliente ' || lpad(c.rk::text, 2, '0')
         ELSE (SELECT nome FROM _nomes WHERE i = 1 + ((c.rk - 1) % (SELECT count(*) FROM _nomes)))
              || CASE WHEN c.rk > (SELECT count(*) FROM _nomes) THEN ' ' || ((c.rk - 1) / (SELECT count(*) FROM _nomes) + 1) ELSE '' END
       END AS fake_name
FROM (SELECT client_name, dense_rank() OVER (ORDER BY md5(client_name)) AS rk
      FROM (SELECT DISTINCT client_name FROM conveyors WHERE coalesce(client_name,'') <> '') d) c;

UPDATE conveyors cv SET client_name = m.fake_name
FROM _map_cliente m WHERE cv.client_name = m.real_name;

-- 2. Placas: formato Mercosul fictício, estável por placa real
CREATE TEMP TABLE _map_placa AS
SELECT p.plate AS real_plate,
       chr(65 + (rk / 676) % 26) || chr(65 + (rk / 26) % 26) || chr(65 + rk % 26)
       || (rk % 10)::text || chr(65 + (rk * 7) % 26) || lpad(((rk * 37) % 100)::text, 2, '0') AS fake_plate
FROM (SELECT plate, (300 + dense_rank() OVER (ORDER BY md5(upper(plate))))::int AS rk
      FROM (SELECT DISTINCT plate FROM conveyors WHERE coalesce(plate,'') <> '') d) p;

UPDATE conveyors cv SET plate = m.fake_plate
FROM _map_placa m WHERE cv.plate = m.real_plate;

-- 3. IPs e user agents de autenticação
UPDATE production_auth_events SET ip_address = '10.0.0.' || (1 + abs(hashtext(coalesce(ip_address::text,''))) % 250),
                                  user_agent = 'kiosk'
WHERE ip_address IS NOT NULL OR user_agent IS NOT NULL;

COMMIT;

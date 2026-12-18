const express = require("express");
const db = require("./db");
const supabase = require('./supabase');

const app = express();

app.use(express.json());
app.use(express.static("public"));

app.get("/api/test", async (req, res) => {
  try {
    const result = await db.query(
      "select current_database() as database, now() as waktu",
    );

    res.json({
      status: "connected",
      data: result.rows[0],
    });
  } catch (error) {
    console.error(error.message);

    res.status(500).json({
      status: "failed",
      message: "Koneksi database gagal",
    });
  }
});

app.get("/api/mahasiswa", async (req, res) => {
  try {
    const result = await db.query(`
			select
			m.nim,
			m.nama,
			m.kode_prodi,
			p.nama_prodi,
			m.angkatan,
			m.ipk
			from public.mahasiswa m
			inner join public.program_studi p
			on m.kode_prodi = p.kode_prodi
			order by m.nim
		`);

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({
      error: "Gagal mengambil data",
    });
  }
});

app.post('/api/mahasiswa', async (req, res) => {
  try {
    const { nim, nama, kode_prodi, angkatan, ipk } = req.body;

    if (!nim || !nama, !kode_prodi || !Number.isInteger(angkatan) || !Number.isFinite(ipk) || ipk < 0 || ipk > 4) {
      return res.status(400).json({
        error: 'Data mahasiswa tidak valid'
      })
    }

    const result = await db.query(`
      insert into public.mahasiswa (nim, nama,kode_prodi, angkatan, ipk) values ($1, $2, $3, $4, $5) returning *
      `, [nim, nama, kode_prodi, angkatan, ipk]);

    res.status(200).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        error: 'NIM sudah terdaftar'
      });
    }

    if (error.code === '23503') {
      return res.status(400).json({
        error: 'Prodi tidak tersedia'
      });
    }

    return res.status(500).json({
      error: 'Gagal menambahkan mahasiswa'
    });
  }
})

app.put('/api/mahasiswa/:nim', async (req, res) => {
	try {
		const {nim} = req.params;
		const{ipk} = req.body;

		if(typeof ipk !== 'number' || !Number.isFinite(ipk) || ipk < 0 || ipk > 4) {
			return res.status(400).json({
				error: 'IPK harus antara 0 dan 4'
			})
		} 

		const result = await db.query(`
			update public.mahasiswa
			set ipk = $1
			where nim = $2
			returning *
				
		`, [ipk, nim]);

		if (result.rowCount == 0) {
			return res.status(404).json({
				error: 'Mahasiswa tidak ditemukan'
			});
		}

		res.status(200).json(result.rows[0]);
	} catch(error) {
		res.status(500).json({
			error: 'Gagal memperbaharui mahasiswa'
		});
	}
});

app.delete('/api/mahasiswa/:nim', async(req, res) => {
	try {
		const {nim}  = req.params;

		const result = await db.query(`
			delete from public.mahasiswa
			where nim = $1
			returning nim
		`, [nim]);

		if (result.rowCount == 0) {
			return res.status(404).json({
				error: 'Mahasiswa tidak ditemukan'
			});

		}

		res.json({
			message: 'Mahasiswa berhasil dihapus'
		});
	} catch (error) {
		if (error.code === '23503') {
			return res.status(409).json({
				error: 'Mahasiswa masih memiliki KRS'
			});
		}

		res.status(500).json({
			error: 'Gagal menghapus mahasiswa'
		})
	}
});

app.get('/api/sdk/prodi', async (req, res) => {
	const {data, error} = await supabase
	.from('program_studi')
	.select('*')
	.order('kode_prodi');

	if(error) {
		return res.status(500).json({
			error: 'Gagal mengambil program studi'
		});
	}

	res.json(data);
});

app.get('/api/krs', async(req, res) => {
	const {data, error} = await supabase
	.from('v_krs_mahasiswa')
	.select('*');

	if(error) {
		console.error(error);
		return res.status(500).json({
			error: 'Gagal mengambil KRS'
		});
	}

	res.json(data);
});

app.get("/api/krs", async (req, res) => {
  try {
    const result = await db.query(`
			select * from public.v_krs_mahasiswa
		`);

    res.json(result.rows);
  } catch (error) {
    res.status(500).json({
      error: "Gagal mengambil data",
    });
  }
});


app.get('/api/statistik/prodi', async(req, res) => {
  try {
    const result = await db.query(`
    			select
			p.kode_prodi,
			p.nama_prodi,
			count(m.*) as jumlah_mhs,
			round(avg(m.ipk)::numeric, 2) as rata_rata_ipk,
			max(m.ipk) as ipk_tertinggi
			from program_studi p
			left join mahasiswa m on m.kode_prodi = p.kode_prodi
			group by p.kode_prodi, p.nama_prodi;
		`);

    res.json(result.rows);
  } catch (error) {
	  console.error(error);
    res.status(500).json({
      error: "Gagal mengambil data",
    });
  }
});

app.get('/api/test-api', async (req, res) => {
	const {data, error} = await supabase
	.from('mahasiswa')
	.select('*')

	if(error) {
		console.error(error);
		return res.status(500).json({
			error: 'Gagal mengambil mahasiswa dengan SDK'
		});
	}

	res.json(data);
});

const PORT = process.env.PORT || 3000;

if (require.main === module) {
  app.listen(PORT, "127.0.0.1", () => {
    console.log(`http://localhost:${PORT}`);
  });
}

module.exports = app;

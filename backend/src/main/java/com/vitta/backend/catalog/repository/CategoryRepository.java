package com.vitta.backend.catalog.repository;

import java.util.List;

import com.vitta.backend.catalog.entity.Category;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface CategoryRepository extends JpaRepository<Category, Long> {

	List<Category> findAllByOrderByNameAsc();

	/** Categories with at least one active product: the ones the store shows as filters. */
	@Query("""
			select c from Category c
			where exists (select 1 from Product p where p.category = c and p.active = true)
			order by c.name asc
			""")
	List<Category> findAllWithActiveProductsOrderByNameAsc();

	boolean existsBySlug(String slug);

	boolean existsBySlugAndIdNot(String slug, Long id);

}
